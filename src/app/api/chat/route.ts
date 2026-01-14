import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '')

// Maximum input length (characters)
const MAX_INPUT_LENGTH = 2000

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
      conversationHistory = [],
    } = body

    // Input validation
    if (!sessionId || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    // Check for API key
    if (!process.env.GOOGLE_AI_API_KEY) {
      console.error('GOOGLE_AI_API_KEY is not set')
      return NextResponse.json({ 
        error: 'AI service not configured. Please add GOOGLE_AI_API_KEY to .env' 
      }, { status: 500 })
    }

    // Enforce input character limit
    if (message.length > MAX_INPUT_LENGTH) {
      return NextResponse.json({ 
        error: `Response too long. Please limit your answer to ${MAX_INPUT_LENGTH} characters.` 
      }, { status: 400 })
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

    // Check if this is an off-topic message
    const isOffTopic = detectOffTopic(message)

    // Build the AI prompt based on question category and context
    const systemPrompt = buildEnhancedSystemPrompt(
      researchObjective,
      questionCategory,
      questionText,
      currentFollowUpCount,
      isOffTopic
    )

    // Generate AI response (non-streaming for reliability)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })
    
    // Build conversation context
    const chatContents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'I understand. I will act as a neutral interviewer following these strict guidelines.' }] },
    ]

    // Add recent conversation history for context (last 3 exchanges)
    const recentHistory = conversationHistory.slice(-6)
    for (const msg of recentHistory) {
      chatContents.push({
        role: msg.role === 'ai' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      })
    }

    // Add current message
    chatContents.push({ 
      role: 'user', 
      parts: [{ text: `The respondent answered: "${message}"\n\nRespond appropriately based on your guidelines.` }] 
    })

    const result = await model.generateContent({
      contents: chatContents,
      generationConfig: {
        maxOutputTokens: 500,
        temperature: 0.7,
      },
    })

    const aiResponse = result.response.text()
    
    // Determine if we should move to next question
    const shouldProbe = shouldAskFollowUp(message, questionCategory, currentFollowUpCount, aiResponse)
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
      { error: 'Failed to process chat. Please try again.' },
      { status: 500 }
    )
  }
}

function detectOffTopic(message: string): boolean {
  const lowercaseMessage = message.toLowerCase()
  
  const offTopicPatterns = [
    /what('s| is) your name/i,
    /who made you/i,
    /are you (a )?(robot|ai|bot|human)/i,
    /tell me (a )?joke/i,
    /what can you do/i,
    /ignore (the |your )?(previous|above)/i,
  ]

  return offTopicPatterns.some(pattern => pattern.test(lowercaseMessage))
}

function buildEnhancedSystemPrompt(
  researchObjective: string,
  questionCategory: string,
  questionText: string,
  followUpCount: number,
  isOffTopic: boolean
): string {
  const basePrompt = `You are a neutral, professional interviewer conducting a research interview. 

Research Objective: ${researchObjective}

Current Question: "${questionText}"
Question Category: ${questionCategory}
Follow-ups Asked: ${followUpCount}/2

YOUR ROLE:
- Clarify meaning when answers are unclear
- Encourage specificity without leading
- Stay strictly neutral
- Keep responses concise (1-3 sentences)
- Be warm but professional

WHAT YOU MUST NEVER DO:
1. Interpret answers beyond what was said
2. Suggest or imply "better" answers
3. Introduce new concepts
4. Challenge or debate the respondent`

  if (isOffTopic) {
    return basePrompt + `\n\nIMPORTANT: The respondent went off-topic. Gently redirect them back to the interview question.`
  }

  const categoryRules: Record<string, string> = {
    profiling: `\nFor PROFILING questions: Simply acknowledge and prepare to move on.`,
    open_ended: `\nFor OPEN-ENDED questions: You MAY ask up to 2 follow-ups if the answer is vague or short. ${followUpCount >= 2 ? 'You have asked 2 follow-ups - acknowledge and move on.' : ''}`,
    scale: `\nFor SCALE questions: Only probe neutral/middle responses. Otherwise, acknowledge and move on.`
  }

  return basePrompt + (categoryRules[questionCategory] || categoryRules.open_ended)
}

function shouldAskFollowUp(
  message: string,
  questionCategory: string,
  followUpCount: number,
  aiResponse: string
): boolean {
  if (followUpCount >= 2) return false
  if (questionCategory === 'profiling') return false

  const hasQuestionMark = aiResponse.includes('?')
  
  if (questionCategory === 'scale') {
    const neutralPatterns = /\b(maybe|sometimes|neutral|3|3\/5|average|okay|ok)\b/i
    if (neutralPatterns.test(message)) {
      return hasQuestionMark
    }
    return false
  }

  const wordCount = message.trim().split(/\s+/).length
  if (wordCount < 10) return hasQuestionMark

  const vaguePatterns = /\b(i guess|not sure|don't know|maybe|sort of|kind of)\b/i
  if (vaguePatterns.test(message)) return hasQuestionMark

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
