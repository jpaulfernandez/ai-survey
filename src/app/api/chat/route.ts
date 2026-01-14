import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '')

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      sessionId,
      surveyId,
      questionId,
      message,
      currentQuestionIndex,
      researchObjective,
      questionCategory,
      questionText,
    } = body

    if (!sessionId || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    // Get session to check follow-up count
    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
    })

    if (sessions.docs.length === 0) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const session = sessions.docs[0]
    const currentFollowUpCount = session.followUpCount || 0

    // Build the AI prompt based on question category
    const systemPrompt = buildSystemPrompt(
      researchObjective,
      questionCategory,
      questionText,
      currentFollowUpCount
    )

    // Generate AI response
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })
    
    const result = await model.generateContent({
      contents: [
        { role: 'user', parts: [{ text: systemPrompt }] },
        { role: 'model', parts: [{ text: 'I understand. I will act as a neutral interviewer following these strict guidelines.' }] },
        { role: 'user', parts: [{ text: `The respondent answered: "${message}"\n\nRespond appropriately based on your guidelines.` }] },
      ],
      generationConfig: {
        maxOutputTokens: 500,
        temperature: 0.7,
      },
    })

    const aiResponse = result.response.text()
    
    // Determine if we should move to next question
    const shouldProbe = shouldAskFollowUp(message, questionCategory, currentFollowUpCount)
    const moveToNext = !shouldProbe

    // Save response to database
    await saveResponse(payload, Number(session.id), questionId, message, aiResponse, currentFollowUpCount)

    // Update session
    if (moveToNext) {
      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          currentQuestionIndex: currentQuestionIndex + 1,
          followUpCount: 0,
        },
      })
    } else {
      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          followUpCount: currentFollowUpCount + 1,
        },
      })
    }

    return NextResponse.json({
      response: aiResponse,
      moveToNext,
      followUpCount: moveToNext ? 0 : currentFollowUpCount + 1,
    })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { error: 'Failed to process chat' },
      { status: 500 }
    )
  }
}

function buildSystemPrompt(
  researchObjective: string,
  questionCategory: string,
  questionText: string,
  followUpCount: number
): string {
  const basePrompt = `You are a neutral, professional interviewer conducting a research interview. Your role is to:
- Clarify meaning when answers are unclear
- Encourage specificity without leading
- Ensure the respondent understood the question
- Stay strictly neutral - NEVER interpret, suggest, or imply "better" answers

Research Objective: ${researchObjective}

Current Question: "${questionText}"
Question Category: ${questionCategory}
Follow-ups Asked: ${followUpCount}/2

STRICT RULES:
1. NEVER introduce new concepts
2. NEVER challenge or debate
3. NEVER suggest what the respondent should think
4. Keep responses concise (1-3 sentences)
5. Be warm but professional`

  const categoryRules = {
    profiling: `\nFor PROFILING questions: Do NOT probe unless the answer is clearly invalid (e.g., age=120). Simply acknowledge and move on.`,
    open_ended: `\nFor OPEN-ENDED questions: You MAY ask up to 2 follow-ups if the answer is vague, short, or ambiguous. Ask for examples or clarification. If ${followUpCount >= 2 ? 'you have already asked 2 follow-ups, acknowledge and prepare to move on' : 'the answer is detailed, acknowledge and prepare to move on'}.`,
    scale: `\nFor SCALE questions: Only probe if the response is neutral/middle (e.g., 3 out of 5). Ask why they chose that middle value. Otherwise, acknowledge and move on.`
  }

  return basePrompt + (categoryRules[questionCategory as keyof typeof categoryRules] || categoryRules.open_ended)
}

function shouldAskFollowUp(
  message: string,
  questionCategory: string,
  followUpCount: number
): boolean {
  // Max 2 follow-ups
  if (followUpCount >= 2) return false

  // Profiling questions - no follow-ups
  if (questionCategory === 'profiling') return false

  // Scale questions - only probe neutral responses (would need more logic)
  if (questionCategory === 'scale') return false

  // Open-ended - probe if answer is too short
  const wordCount = message.trim().split(/\s+/).length
  if (wordCount < 10) return true

  return false
}

async function saveResponse(
  payload: Awaited<ReturnType<typeof getPayload>>,
  sessionId: number,
  questionId: string,
  userMessage: string,
  aiResponse: string,
  followUpCount: number
) {
  // Check if response already exists for this question
  const existingResponses = await payload.find({
    collection: 'responses',
    where: {
      and: [
        { session: { equals: sessionId } },
        { question: { equals: questionId } },
      ],
    },
    limit: 1,
  })

  const chatEntry = {
    role: 'user' as const,
    content: userMessage,
    timestamp: new Date().toISOString(),
  }

  const aiChatEntry = {
    role: 'ai' as const,
    content: aiResponse,
    timestamp: new Date().toISOString(),
  }

  if (existingResponses.docs.length > 0) {
    // Update existing response
    const existing = existingResponses.docs[0]
    const existingChatLog = (existing.chatLog || []).map((entry) => ({
      role: entry.role as 'user' | 'ai',
      content: entry.content || '',
      timestamp: entry.timestamp || '',
    }))
    
    await payload.update({
      collection: 'responses',
      id: existing.id,
      data: {
        finalAnswer: userMessage,
        followUpCount: followUpCount + 1,
        chatLog: [...existingChatLog, chatEntry, aiChatEntry],
      },
    })
  } else {
    // Create new response
    await payload.create({
      collection: 'responses',
      data: {
        session: sessionId,
        question: Number(questionId),
        originalAnswer: userMessage,
        finalAnswer: userMessage,
        followUpCount: 0,
        chatLog: [chatEntry, aiChatEntry],
      },
    })
  }
}
