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
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      sessionId,
      message,
      isInitial = false,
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

    const questions: QuestionFromSet[] = questionSet.questions || []
    if (questions.length === 0) {
      return NextResponse.json({ error: 'No questions in this survey' }, { status: 400 })
    }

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

    return NextResponse.json({
      message: result.message,
      currentQuestionId: result.nextQuestionId,
      isComplete: false,
      answeredQuestions: result.updatedState.answeredQuestions,
      aiCallCount: result.updatedState.aiCallCount,
      posture: result.posture,
      strategy: result.strategy,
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

  // Build a warm, friendly greeting
  let greeting = `Hi there! 👋 Welcome to the "${survey.title}" interview.\n\n`
  greeting += `I'll be asking you a few questions. Feel free to share as much or as little as you're comfortable with.\n\n`
  greeting += `Let's get started!\n\n${firstQuestion.text}`

  // Add options if applicable
  if (firstQuestion.options && firstQuestion.options.length > 0) {
    const optionsList = firstQuestion.options.map((o: any) => o.label).join(', ')
    greeting += ` (Options: ${optionsList})`
  }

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

  return NextResponse.json({
    message: greeting,
    currentQuestionId: firstQuestion.questionId,
    isComplete: false,
    answeredQuestions: allAnswers,
    aiCallCount: 0,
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
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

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
