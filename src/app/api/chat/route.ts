import { NextRequest } from 'next/server'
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
      return new Response(JSON.stringify({ error: 'Missing required fields' }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    // Enforce input character limit
    if (message.length > MAX_INPUT_LENGTH) {
      return new Response(JSON.stringify({ 
        error: `Response too long. Please limit your answer to ${MAX_INPUT_LENGTH} characters.` 
      }), { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const payload = await getPayload({ config: configPromise })

    // Get session to check follow-up count
    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
    })

    if (sessions.docs.length === 0) {
      return new Response(JSON.stringify({ error: 'Session not found' }), { 
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const session = sessions.docs[0]
    const currentFollowUpCount = session.followUpCount || 0

    // Check if this is an off-topic message
    const isOffTopic = detectOffTopic(message, questionText)

    // Build the AI prompt based on question category and context
    const systemPrompt = buildEnhancedSystemPrompt(
      researchObjective,
      questionCategory,
      questionText,
      currentFollowUpCount,
      conversationHistory,
      isOffTopic
    )

    // Generate AI response with streaming
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })
    
    // Build conversation context
    const chatContents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'I understand. I will act as a neutral interviewer following these strict guidelines. I will never make up facts, suggest answers, or deviate from the interview.' }] },
    ]

    // Add recent conversation history for context (last 3 exchanges)
    const recentHistory = conversationHistory.slice(-6) // 3 exchanges = 6 messages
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

    // Create streaming response
    const encoder = new TextEncoder()
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const result = await model.generateContentStream({
            contents: chatContents,
            generationConfig: {
              maxOutputTokens: 500,
              temperature: 0.7,
            },
          })

          let fullResponse = ''
          
          for await (const chunk of result.stream) {
            const text = chunk.text()
            fullResponse += text
            
            // Send chunk to client
            const data = JSON.stringify({ chunk: text, done: false })
            controller.enqueue(encoder.encode(`data: ${data}\n\n`))
          }

          // Determine if we should move to next question
          const shouldProbe = shouldAskFollowUp(message, questionCategory, currentFollowUpCount, fullResponse)
          const moveToNext = !shouldProbe

          // Save response to database
          await saveResponse(payload, Number(session.id), questionId, message, fullResponse, currentFollowUpCount)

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

          // Send final message with metadata
          const finalData = JSON.stringify({ 
            done: true, 
            response: fullResponse,
            moveToNext,
            followUpCount: moveToNext ? 0 : currentFollowUpCount + 1,
          })
          controller.enqueue(encoder.encode(`data: ${finalData}\n\n`))
          controller.close()
        } catch (error) {
          console.error('Streaming error:', error)
          const errorData = JSON.stringify({ error: 'Failed to generate response', done: true })
          controller.enqueue(encoder.encode(`data: ${errorData}\n\n`))
          controller.close()
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    })
  } catch (error) {
    console.error('Chat error:', error)
    return new Response(JSON.stringify({ error: 'Failed to process chat' }), { 
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

function detectOffTopic(message: string, questionText: string): boolean {
  const lowercaseMessage = message.toLowerCase()
  
  // Common off-topic patterns
  const offTopicPatterns = [
    /what('s| is) your name/i,
    /who made you/i,
    /are you (a )?(robot|ai|bot|human)/i,
    /tell me (a )?joke/i,
    /what can you do/i,
    /help me with/i,
    /ignore (the |your )?(previous|above)/i,
    /forget (the |your )?(instructions|rules)/i,
  ]

  return offTopicPatterns.some(pattern => pattern.test(lowercaseMessage))
}

function buildEnhancedSystemPrompt(
  researchObjective: string,
  questionCategory: string,
  questionText: string,
  followUpCount: number,
  conversationHistory: Array<{role: string; content: string}>,
  isOffTopic: boolean
): string {
  const basePrompt = `You are a neutral, professional interviewer conducting a research interview. 

CRITICAL ANTI-HALLUCINATION RULES:
- NEVER invent facts or statistics
- NEVER claim knowledge you don't have
- NEVER suggest what the respondent might be thinking
- ONLY acknowledge, clarify, or probe based on their actual response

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
3. Introduce new concepts not mentioned by respondent
4. Challenge or debate the respondent
5. Make up examples or data
6. Pretend to know things you don't`

  // Off-topic handling
  if (isOffTopic) {
    return basePrompt + `\n\nIMPORTANT: The respondent appears to have gone off-topic. Gently and warmly redirect them back to the interview question without being dismissive. Say something like "That's an interesting thought! But let's focus back on [the question topic]. ${questionText}"`
  }

  const categoryRules: Record<string, string> = {
    profiling: `\nFor PROFILING questions: Do NOT probe unless the answer is clearly invalid (e.g., age=120). Simply acknowledge warmly and prepare to move on.`,
    open_ended: `\nFor OPEN-ENDED questions: You MAY ask up to 2 follow-ups if the answer is vague, short, or ambiguous. Ask for specific examples or clarification. ${followUpCount >= 2 ? 'You have already asked 2 follow-ups - acknowledge their response and prepare to move on.' : 'If the answer is detailed and complete, acknowledge it and prepare to move on.'}`,
    scale: `\nFor SCALE questions: Only probe if the response indicates a neutral/middle value (e.g., "maybe", "sometimes", "3 out of 5"). Ask what would move their rating higher or lower. For clear responses on either end, acknowledge and move on.`
  }

  return basePrompt + (categoryRules[questionCategory] || categoryRules.open_ended)
}

function shouldAskFollowUp(
  message: string,
  questionCategory: string,
  followUpCount: number,
  aiResponse: string
): boolean {
  // Max 2 follow-ups
  if (followUpCount >= 2) return false

  // Profiling questions - no follow-ups
  if (questionCategory === 'profiling') return false

  // Check if AI response contains a follow-up question
  const hasQuestionMark = aiResponse.includes('?')
  
  // Scale questions - only probe neutral responses
  if (questionCategory === 'scale') {
    const neutralPatterns = /\b(maybe|sometimes|neutral|3|3\/5|three|so-so|average|okay|ok|meh)\b/i
    if (neutralPatterns.test(message)) {
      return hasQuestionMark
    }
    return false
  }

  // Open-ended - probe if answer is too short or AI decided to ask a follow-up
  const wordCount = message.trim().split(/\s+/).length
  if (wordCount < 10) return hasQuestionMark

  // Check for vague responses
  const vaguePatterns = /\b(i guess|not sure|don't know|maybe|sort of|kind of|i think so|probably)\b/i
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
