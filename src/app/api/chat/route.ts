import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '')

// Maximum input length (characters)
const MAX_INPUT_LENGTH = 2000

interface QuestionFromSet {
  questionId: string
  text: string
  type: string
  options?: { label: string; value: string }[]
  required?: boolean
  category: string
  dependsOnQuestion?: string
  dependsOnAnswer?: string
}

interface AnsweredQuestion {
  questionId: string
  questionText: string
  answer: string
  skipped: boolean
  skippedReason?: 'dependency' | 'user'
}

interface AIResponse {
  message: string
  currentQuestionId: string | null
  isComplete: boolean
  answeredQuestions: AnsweredQuestion[]
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      sessionId,
      surveyId,
      message,
      isInitial = false, // Flag for first message to start interview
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
      depth: 2, // Populate survey and questionSet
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
    const currentFollowUpCount = session.followUpCount || 0

    // Build the comprehensive AI prompt
    const systemPrompt = buildAIInterviewPrompt(
      survey.title,
      survey.researchObjective || '',
      questions,
      answeredQuestions,
      currentFollowUpCount
    )

    // Generate AI response
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })
    
    // Build conversation contents
    const chatContents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'I understand. I will conduct this interview following the guidelines and respond with valid JSON.' }] },
    ]

    // Add user message (or initial prompt)
    if (isInitial) {
      chatContents.push({ 
        role: 'user', 
        parts: [{ text: 'Please start the interview with a brief greeting and ask the first applicable question.' }] 
      })
    } else {
      chatContents.push({ 
        role: 'user', 
        parts: [{ text: `The respondent answered: "${message}"\n\nProcess this answer and respond with your next action in JSON format.` }] 
      })
    }

    // Retry logic with exponential backoff for rate limits
    const MAX_RETRIES = 3
    let aiResponseText = ''
    
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const result = await model.generateContent({
          contents: chatContents,
          generationConfig: {
            maxOutputTokens: 1000,
            temperature: 0.7,
            responseMimeType: 'application/json',
          },
        })
        aiResponseText = result.response.text()
        break // Success, exit retry loop
      } catch (error: unknown) {
        const err = error as { status?: number; message?: string }
        
        if (err.status === 429 && attempt < MAX_RETRIES) {
          // Rate limited - wait with exponential backoff before retry
          const waitTime = (attempt + 1) * 3000
          console.log(`Rate limited. Waiting ${waitTime}ms before retry ${attempt + 1}...`)
          await new Promise(resolve => setTimeout(resolve, waitTime))
          continue
        }
        
        // Return user-friendly rate limit error
        if (err.status === 429) {
          return NextResponse.json({
            error: "The interview service is temporarily busy. Please wait a moment and try again.",
          }, { status: 503 })
        }
        
        // Re-throw other errors
        throw error
      }
    }
    
    // Parse AI response with improved fallback
    let aiResponse: AIResponse
    try {
      aiResponse = JSON.parse(aiResponseText)
    } catch {
      console.error('Failed to parse AI response:', aiResponseText)
      
      // Try to extract message from malformed JSON using regex
      const messageMatch = aiResponseText.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)"/s)
      
      if (messageMatch) {
        // Found a message field, use it
        const extractedMessage = messageMatch[1]
          .replace(/\\n/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\')
        
        aiResponse = {
          message: extractedMessage,
          currentQuestionId: null,
          isComplete: false,
          answeredQuestions: answeredQuestions,
        }
      } else {
        // Could not extract message, return friendly error
        return NextResponse.json({
          message: "I apologize, I had trouble processing that. Could you please try again?",
          currentQuestionId: session.currentQuestionId || null,
          isComplete: false,
          answeredQuestions: answeredQuestions,
        })
      }
    }

    // Calculate follow-up count for current question
    const newFollowUpCount = calculateFollowUpCount(
      aiResponse.currentQuestionId,
      session.currentQuestionId as string | null,
      currentFollowUpCount
    )

    // Update session with new state
    await payload.update({
      collection: 'sessions',
      id: session.id,
      data: {
        currentQuestionId: aiResponse.currentQuestionId,
        answeredQuestions: aiResponse.answeredQuestions,
        followUpCount: newFollowUpCount,
        status: aiResponse.isComplete ? 'completed' : 'in_progress',
        ...(aiResponse.isComplete ? { completedAt: new Date().toISOString() } : {}),
      },
    })

    // Save individual responses to Responses collection
    if (!isInitial && aiResponse.answeredQuestions.length > 0) {
      await saveResponsesToDatabase(
        payload,
        session.id as number,
        aiResponse.answeredQuestions,
        questions
      )
    }

    return NextResponse.json({
      message: aiResponse.message,
      currentQuestionId: aiResponse.currentQuestionId,
      isComplete: aiResponse.isComplete,
      answeredQuestions: aiResponse.answeredQuestions,
    })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { error: 'Failed to process chat. Please try again.' },
      { status: 500 }
    )
  }
}

function buildAIInterviewPrompt(
  surveyTitle: string,
  researchObjective: string,
  questions: QuestionFromSet[],
  answeredQuestions: AnsweredQuestion[],
  currentFollowUpCount: number
): string {
  const questionsDescription = questions.map((q, idx) => {
    const optionsStr = q.options?.map(o => o.label).join(', ') || 'N/A'
    const dependencyStr = q.dependsOnQuestion 
      ? `CONDITIONAL: Only ask if answer to [${q.dependsOnQuestion}] matches "${q.dependsOnAnswer}"`
      : 'Always ask'
    
    return `  ${idx + 1}. [${q.questionId}] "${q.text}"
     - Type: ${q.type}
     - Options: ${optionsStr}
     - Required: ${q.required ? 'Yes' : 'No'}
     - Category: ${q.category}
     - ${dependencyStr}`
  }).join('\n\n')

  const answeredStr = answeredQuestions.length > 0
    ? answeredQuestions.map(a => 
        `  - [${a.questionId}]: ${a.skipped ? `SKIPPED (${a.skippedReason})` : `"${a.answer}"`}`
      ).join('\n')
    : '  None yet'

  return `You are a professional, warm interviewer conducting a structured survey interview.

SURVEY: "${surveyTitle}"
RESEARCH OBJECTIVE (for your context, do not share): ${researchObjective}

QUESTIONS TO ASK (in order):
${questionsDescription}

ALREADY ANSWERED:
${answeredStr}

CURRENT FOLLOW-UP COUNT: ${currentFollowUpCount}/2

INTERVIEW RULES:
1. Ask questions IN ORDER, skipping any whose dependency conditions are not met
2. You may NATURALLY REPHRASE questions to sound conversational, but PRESERVE the core meaning
3. For multiple choice questions, present options naturally in your question
4. PROBING RULES by category:
   - "profiling": No probing, just acknowledge and move on
   - "open_ended": If answer is vague or under 10 words, you may ask ONE clarifying question (max 2 total per question)
   - "scale": Only probe if respondent gives a neutral/middle response
5. When a question's dependency is not met, mark it as skipped with reason "dependency"
6. Keep responses warm but concise (2-3 sentences max)
7. When all applicable questions are answered, thank the respondent and set isComplete to true

RESPONSE FORMAT (strict JSON):
{
  "message": "Your conversational response to the user",
  "currentQuestionId": "q-xxx" or null if complete,
  "isComplete": false or true,
  "answeredQuestions": [
    {
      "questionId": "q-xxx",
      "questionText": "Original question text",
      "answer": "User's answer or empty if skipped",
      "skipped": false,
      "skippedReason": null or "dependency" or "user"
    }
  ]
}

CRITICAL: 
- The answeredQuestions array should include ALL questions answered so far (cumulative)
- Evaluate dependencies based on the LABEL of the answer, not the value
- Do NOT invent new questions
- Do NOT ask questions out of order`
}

function calculateFollowUpCount(
  newQuestionId: string | null,
  previousQuestionId: string | null,
  currentCount: number
): number {
  // If moving to a new question, reset count
  if (newQuestionId !== previousQuestionId) {
    return 0
  }
  // Same question means follow-up was asked
  return currentCount + 1
}

async function saveResponsesToDatabase(
  payload: Awaited<ReturnType<typeof getPayload>>,
  sessionId: number,
  answeredQuestions: AnsweredQuestion[],
  allQuestions: QuestionFromSet[]
) {
  for (const answered of answeredQuestions) {
    // Find the question in the set for metadata
    const questionDef = allQuestions.find(q => q.questionId === answered.questionId)
    
    // Check if response already exists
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
      // Update existing response (answer may have been refined through probing)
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
      // Create new response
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
