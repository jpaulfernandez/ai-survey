/**
 * Chat API Route - Posture-Aware
 * 
 * Architecture (per AI Checks.md):
 * 1. Rule-Based Evaluator (fast path for clear cases)
 * 2. AI Posture Classifier (for ambiguous cases)
 * 3. Response Strategy Selector
 * 4. Template-Driven Response Generator
 */

import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { GoogleGenerativeAI } from '@google/generative-ai'
import {
  processAnswer,
  getNextQuestion,
  type SurveyState,
  type AnsweredQuestion,
  type QuestionContext,
} from '@/lib/chat/surveyEngine'
import type { ResponseHistory } from '@/lib/chat/responseTemplates'

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '')

// Maximum input length (characters)
const MAX_INPUT_LENGTH = 2000
const MAX_PROBES_PER_QUESTION = 2

interface QuestionFromSet {
  questionId: string
  text: string
  type: 'short_text' | 'long_text' | 'multiple_choice' | 'multi_select' | 'likert'
  options?: { label: string; value: string }[]
  required?: boolean
  category: 'profiling' | 'open_ended' | 'scale'
  dependsOnQuestion?: string
  dependsOnAnswer?: string
  orderWeight?: number
}

// Quick acknowledgments for button clicks (randomized for variety)
const BUTTON_ACKNOWLEDGMENTS = [
  'Got it.',
  'Noted.',
  'Okay.',
  'Understood.',
  '',  // Sometimes no ack, just move on
]

function getButtonAcknowledgment(): string {
  return BUTTON_ACKNOWLEDGMENTS[Math.floor(Math.random() * BUTTON_ACKNOWLEDGMENTS.length)]
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      sessionId,
      message,
      isInitial = false,
      messageType = 'text', // 'text' | 'button_click' | 'skip'
      selectedOption,       // For button_click: the selected value(s)
      questionId,           // For button_click: which question this answers
    } = body

    // Input validation
    if (!sessionId) {
      return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 })
    }

    // Check for API key
    if (!process.env.GOOGLE_AI_API_KEY) {
      console.error('GOOGLE_AI_API_KEY is not set')
      return NextResponse.json({ 
        error: 'AI service not configured. Please add GOOGLE_AI_API_KEY to .env' 
      }, { status: 500 })
    }

    // Enforce input character limit (skip for initial)
    if (!isInitial && message && message.length > MAX_INPUT_LENGTH) {
      return NextResponse.json({ 
        error: `Response too long. Please limit your answer to ${MAX_INPUT_LENGTH} characters.` 
      }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    // Get session with survey populated
    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
      depth: 2,
    })

    if (sessions.docs.length === 0) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const session = sessions.docs[0]
    const survey = session.survey as any
    
    if (!survey || typeof survey === 'number') {
      return NextResponse.json({ error: 'Survey not found' }, { status: 404 })
    }

    // Get question set
    const questionSet = survey.questionSet as any
    if (!questionSet || typeof questionSet === 'number') {
      return NextResponse.json({ error: 'Question set not found' }, { status: 404 })
    }

    const questionsRaw: QuestionFromSet[] = questionSet.questions || []
    if (questionsRaw.length === 0) {
      return NextResponse.json({ error: 'No questions in this survey' }, { status: 400 })
    }

    // Sort questions by category priority + orderWeight (F01)
    const categoryPriority = { profiling: 0, open_ended: 1, scale: 1 }
    const questions = [...questionsRaw].sort((a, b) => {
      const priorityA = categoryPriority[a.category] ?? 1
      const priorityB = categoryPriority[b.category] ?? 1
      if (priorityA !== priorityB) return priorityA - priorityB
      return (a.orderWeight || 0) - (b.orderWeight || 0)
    })

    // Get current state from session
    const answeredQuestions: AnsweredQuestion[] = (session.answeredQuestions as AnsweredQuestion[]) || []
    const responseHistory: ResponseHistory = (session.probeHistory as ResponseHistory) || {}
    const currentProbeCount = session.followUpCount || 0
    const aiCallCount = session.aiCallCount || 0

    // Handle initial greeting
    if (isInitial) {
      return await handleInitialGreeting(
        payload,
        session,
        survey,
        questions,
        answeredQuestions
      )
    }

    // Get current question
    const currentQuestionId = session.currentQuestionId as string | null
    const currentQuestion = questions.find(q => q.questionId === currentQuestionId)

    if (!currentQuestion) {
      return NextResponse.json({ 
        error: 'Current question not found' 
      }, { status: 400 })
    }

    // Calculate progress
    const totalRequired = questions.filter(q => q.required !== false).length
    const answeredCount = answeredQuestions.filter(a => !a.skipped).length

    // Handle button click (direct answer, skip AI evaluation)
    if (messageType === 'button_click' && selectedOption !== undefined) {
      const answerValue = Array.isArray(selectedOption) 
        ? selectedOption.join(', ') 
        : selectedOption

      // Record the answer directly
      const newAnswer: AnsweredQuestion = {
        questionId: currentQuestion.questionId,
        questionText: currentQuestion.text,
        answer: answerValue,
        skipped: false,
      }

      const updatedAnswers = [...answeredQuestions, newAnswer]

      const { question: nextQ, skippedQuestions } = getNextQuestion(
        questions as QuestionContext[],
        updatedAnswers,
        currentQuestion.questionId
      )

      const allAnswers = [...updatedAnswers, ...skippedQuestions]
      const isComplete = !nextQ

      // Handle transition acknowledgment (F01)
      const justFinishedProfiling = 
        currentQuestion.category === 'profiling' && 
        nextQ?.category !== 'profiling'

      // Handle completion
      if (isComplete) {
        const summary = await generateAISummary(survey.title, allAnswers, questions)
        
        await payload.update({
          collection: 'sessions',
          id: session.id,
          data: {
            currentQuestionId: null,
            answeredQuestions: allAnswers,
            followUpCount: 0,
            status: 'completed',
            completedAt: new Date().toISOString(),
            aiSummary: summary,
          },
        })

        await saveResponsesToDatabase(payload, session.id as number, allAnswers, questions)

        return NextResponse.json({
          message: "Great, that's everything! Thanks for completing the interview. Your responses have been recorded.",
          currentQuestionId: null,
          isComplete: true,
          answeredQuestions: allAnswers,
          nextQuestion: null,
          progress: {
            current: allAnswers.filter(a => !a.skipped).length,
            total: totalRequired,
            answered: allAnswers.filter(a => !a.skipped).length,
          },
        })
      }

      // Build acknowledgment for button click
      const ack = getButtonAcknowledgment()
      let nextQuestionMessage = `${ack} ${nextQ!.text}`

      // Add transition phrase if moving from profiling to main (F01)
      if (justFinishedProfiling) {
        nextQuestionMessage = `Great, thanks for that info! Now, let's dive into the main interview.\n\n${nextQ!.text}`
      }

      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          currentQuestionId: nextQ!.questionId,
          answeredQuestions: allAnswers,
          followUpCount: 0,
          status: 'in_progress',
        },
      })

      await saveResponsesToDatabase(payload, session.id as number, allAnswers, questions)

      return NextResponse.json({
        message: nextQuestionMessage,
        currentQuestionId: nextQ!.questionId,
        isComplete: false,
        answeredQuestions: allAnswers,
        nextQuestion: {
          id: nextQ!.questionId,
          text: nextQ!.text,
          type: nextQ!.type,
          options: nextQ!.options,
          required: nextQ!.required !== false,
        },
        progress: {
          current: allAnswers.filter(a => !a.skipped).length + 1,
          total: totalRequired,
          answered: allAnswers.filter(a => !a.skipped).length,
        },
      })
    }

    // Handle skip signal
    if (messageType === 'skip') {
      const skipAnswer: AnsweredQuestion = {
        questionId: currentQuestion.questionId,
        questionText: currentQuestion.text,
        answer: '',
        skipped: true,
        skippedReason: 'user',
      }

      const updatedAnswers = [...answeredQuestions, skipAnswer]
      const { question: nextQ, skippedQuestions } = getNextQuestion(
        questions as QuestionContext[],
        updatedAnswers,
        currentQuestion.questionId
      )

      const allAnswers = [...updatedAnswers, ...skippedQuestions]
      const isComplete = !nextQ

      // Handle transition acknowledgment (F01)
      const justFinishedProfiling = 
        currentQuestion.category === 'profiling' && 
        nextQ?.category !== 'profiling'

      if (isComplete) {
        const summary = await generateAISummary(survey.title, allAnswers, questions)
        
        await payload.update({
          collection: 'sessions',
          id: session.id,
          data: {
            currentQuestionId: null,
            answeredQuestions: allAnswers,
            followUpCount: 0,
            status: 'completed',
            completedAt: new Date().toISOString(),
            aiSummary: summary,
          },
        })

        await saveResponsesToDatabase(payload, session.id as number, allAnswers, questions)

        return NextResponse.json({
          message: "No problem! That's all for now. Thanks for your time.",
          currentQuestionId: null,
          isComplete: true,
          answeredQuestions: allAnswers,
          nextQuestion: null,
          progress: {
            current: allAnswers.filter(a => !a.skipped).length,
            total: totalRequired,
            answered: allAnswers.filter(a => !a.skipped).length,
          },
        })
      }

      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          currentQuestionId: nextQ!.questionId,
          answeredQuestions: allAnswers,
          followUpCount: 0,
          status: 'in_progress',
        },
      })

      await saveResponsesToDatabase(payload, session.id as number, allAnswers, questions)

      return NextResponse.json({
        message: `No problem, let's move on. ${nextQ!.text}`,
        currentQuestionId: nextQ!.questionId,
        isComplete: false,
        answeredQuestions: allAnswers,
        nextQuestion: {
          id: nextQ!.questionId,
          text: nextQ!.text,
          type: nextQ!.type,
          options: nextQ!.options,
          required: nextQ!.required !== false,
        },
        progress: {
          current: allAnswers.filter(a => !a.skipped).length + 1,
          total: totalRequired,
          answered: allAnswers.filter(a => !a.skipped).length,
        },
      })
    }

    // Process answer through the posture-aware survey engine
    const state: SurveyState = {
      currentQuestionId,
      answeredQuestions,
      responseHistory,
      probeCount: currentProbeCount,
      aiCallCount,
      isComplete: false,
    }

    const result = await processAnswer(
      message,
      currentQuestion as QuestionContext,
      state,
      questions as QuestionContext[],
      {
        apiKey: process.env.GOOGLE_AI_API_KEY!,
        maxProbesPerQuestion: MAX_PROBES_PER_QUESTION,
      }
    )

    // Handle survey completion with AI summary
    if (result.isComplete) {
      const summary = await generateAISummary(
        survey.title,
        result.updatedState.answeredQuestions,
        questions
      )

      // Update session with completion
      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          currentQuestionId: null,
          answeredQuestions: result.updatedState.answeredQuestions,
          probeHistory: result.updatedState.responseHistory,
          followUpCount: 0,
          aiCallCount: result.updatedState.aiCallCount + (summary ? 1 : 0),
          status: 'completed',
          completedAt: new Date().toISOString(),
          aiSummary: summary,
        },
      })

      // Save final responses
      await saveResponsesToDatabase(
        payload,
        session.id as number,
        result.updatedState.answeredQuestions,
        questions
      )

      return NextResponse.json({
        message: result.message,
        currentQuestionId: null,
        isComplete: true,
        answeredQuestions: result.updatedState.answeredQuestions,
        aiCallCount: result.updatedState.aiCallCount + (summary ? 1 : 0),
        posture: result.posture,
        strategy: result.strategy,
        nextQuestion: null,
        progress: {
          current: result.updatedState.answeredQuestions.filter(a => !a.skipped).length,
          total: totalRequired,
          answered: result.updatedState.answeredQuestions.filter(a => !a.skipped).length,
        },
      })
    }

    // Update session with new state
    await payload.update({
      collection: 'sessions',
      id: session.id,
      data: {
        currentQuestionId: result.nextQuestionId,
        answeredQuestions: result.updatedState.answeredQuestions,
        probeHistory: result.updatedState.responseHistory,
        followUpCount: result.updatedState.probeCount,
        aiCallCount: result.updatedState.aiCallCount,
        status: 'in_progress',
      },
    })

    // Save responses
    if (result.updatedState.answeredQuestions.length > 0) {
      await saveResponsesToDatabase(
        payload,
        session.id as number,
        result.updatedState.answeredQuestions,
        questions
      )
    }

    // Get next question metadata for UI
    const nextQ = result.nextQuestionId 
      ? questions.find(q => q.questionId === result.nextQuestionId)
      : null

    return NextResponse.json({
      message: result.message,
      currentQuestionId: result.nextQuestionId,
      isComplete: false,
      answeredQuestions: result.updatedState.answeredQuestions,
      aiCallCount: result.updatedState.aiCallCount,
      posture: result.posture,
      strategy: result.strategy,
      nextQuestion: nextQ ? {
        id: nextQ.questionId,
        text: nextQ.text,
        type: nextQ.type,
        options: nextQ.options,
        required: nextQ.required !== false,
      } : null,
      progress: {
        current: result.updatedState.answeredQuestions.filter(a => !a.skipped).length + 1,
        total: totalRequired,
        answered: result.updatedState.answeredQuestions.filter(a => !a.skipped).length,
      },
    })

  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { error: 'Failed to process chat. Please try again.' },
      { status: 500 }
    )
  }
}

/**
 * Handle initial greeting - warm, friendly welcome
 */
async function handleInitialGreeting(
  payload: Awaited<ReturnType<typeof getPayload>>,
  session: any,
  survey: any,
  questions: QuestionFromSet[],
  answeredQuestions: AnsweredQuestion[]
) {
  // Find first applicable question
  const { question: firstQuestion, skippedQuestions } = getNextQuestion(
    questions as QuestionContext[],
    answeredQuestions,
    null
  )

  if (!firstQuestion) {
    return NextResponse.json({
      message: "This survey has no questions available.",
      currentQuestionId: null,
      isComplete: true,
      answeredQuestions: [],
    })
  }

  // Build a warm, friendly greeting (SEPARATE from first question)
  const greeting = `Hi there! 👋 Welcome to the "${survey.title}" interview.\n\nI'll be asking you a few questions. Feel free to share as much or as little as you're comfortable with.\n\nLet's get started!`

  // Question will be displayed separately via nextQuestion metadata

  // Update session with skipped questions and first question
  const allAnswers = [...answeredQuestions, ...skippedQuestions]
  
  await payload.update({
    collection: 'sessions',
    id: session.id,
    data: {
      currentQuestionId: firstQuestion.questionId,
      answeredQuestions: allAnswers,
      status: 'in_progress',
    },
  })

  // Calculate total required for progress
  const totalRequired = questions.filter(q => q.required !== false).length

  return NextResponse.json({
    message: greeting,
    currentQuestionId: firstQuestion.questionId,
    isComplete: false,
    answeredQuestions: allAnswers,
    aiCallCount: 0,
    nextQuestion: {
      id: firstQuestion.questionId,
      text: firstQuestion.text,
      type: firstQuestion.type,
      options: firstQuestion.options,
      required: firstQuestion.required !== false,
    },
    progress: {
      current: 1,
      total: totalRequired,
      answered: 0,
    },
  })
}

/**
 * Generate AI summary of session (only on completion)
 */
async function generateAISummary(
  surveyTitle: string,
  answeredQuestions: AnsweredQuestion[],
  questions: QuestionFromSet[]
): Promise<string | null> {
  if (!process.env.GOOGLE_AI_API_KEY) return null

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

    const answersContext = answeredQuestions
      .filter(a => !a.skipped && a.answer.trim())
      .map(a => `Q: ${a.questionText}\nA: ${a.answer}`)
      .join('\n\n')

    if (!answersContext) return null

    const prompt = `Summarize this survey response in 3-5 sentences. Focus on key themes and notable responses. Be objective and neutral.

Survey: "${surveyTitle}"

Responses:
${answersContext}

Summary:`

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 200,
        temperature: 0.3,
      },
    })

    return result.response.text().trim()
  } catch (error) {
    console.error('Failed to generate AI summary:', error)
    return null
  }
}

/**
 * Save responses to the Responses collection
 */
async function saveResponsesToDatabase(
  payload: Awaited<ReturnType<typeof getPayload>>,
  sessionId: number,
  answeredQuestions: AnsweredQuestion[],
  allQuestions: QuestionFromSet[]
) {
  for (const answered of answeredQuestions) {
    const questionDef = allQuestions.find(q => q.questionId === answered.questionId)
    
    const existingResponses = await payload.find({
      collection: 'responses',
      where: {
        and: [
          { session: { equals: sessionId } },
          { questionId: { equals: answered.questionId } },
        ],
      },
      limit: 1,
    })

    if (existingResponses.docs.length > 0) {
      const existing = existingResponses.docs[0]
      await payload.update({
        collection: 'responses',
        id: existing.id,
        data: {
          finalAnswer: answered.answer,
          skipped: answered.skipped,
          ...(answered.skippedReason ? { skippedReason: answered.skippedReason } : {}),
        },
      })
    } else {
      await payload.create({
        collection: 'responses',
        data: {
          session: sessionId,
          questionId: answered.questionId,
          questionText: answered.questionText || questionDef?.text || '',
          originalAnswer: answered.answer,
          finalAnswer: answered.answer,
          skipped: answered.skipped,
          ...(answered.skippedReason ? { skippedReason: answered.skippedReason } : {}),
          followUpCount: 0,
          chatLog: [],
        },
      })
    }
  }
}
