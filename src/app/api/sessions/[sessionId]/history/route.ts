import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    
    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID required' }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    // Get session
    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
    })

    if (sessions.docs.length === 0) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const session = sessions.docs[0]

    // Get all responses for this session
    const responses = await payload.find({
      collection: 'responses',
      where: { session: { equals: session.id } },
      depth: 1,
      sort: 'createdAt',
    })

    // Reconstruct chat messages from responses
    const messages: { role: string; content: string; timestamp: string }[] = []

    // Add initial greeting
    const surveyId = typeof session.survey === 'object' ? session.survey.id : session.survey
    const survey = await payload.findByID({
      collection: 'surveys',
      id: surveyId,
      depth: 0,
    })
    
    if (survey) {
      messages.push({
        role: 'ai',
        content: `Hello! Thank you for participating in this interview about "${survey.title}". I'll be asking you some questions, and feel free to share as much detail as you're comfortable with. Let's begin!`,
        timestamp: session.createdAt || new Date().toISOString(),
      })
    }

    // Add chat logs from each response
    for (const response of responses.docs) {
      if (response.chatLog && Array.isArray(response.chatLog)) {
        for (const entry of response.chatLog) {
          messages.push({
            role: entry.role || 'user',
            content: entry.content || '',
            timestamp: entry.timestamp || new Date().toISOString(),
          })
        }
      }
    }

    return NextResponse.json({
      messages,
      currentQuestionIndex: session.currentQuestionIndex || 0,
      status: session.status,
    })
  } catch (error) {
    console.error('Session history error:', error)
    return NextResponse.json(
      { error: 'Failed to load session history' },
      { status: 500 }
    )
  }
}
