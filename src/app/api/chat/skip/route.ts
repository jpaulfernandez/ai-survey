import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { sessionId, questionId, questionText } = body

    if (!sessionId || !questionId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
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

    // Create a skipped response record
    await payload.create({
      collection: 'responses',
      data: {
        session: session.id,
        questionId: questionId,
        questionText: questionText || '',
        skipped: true,
        skippedReason: 'user',
        originalAnswer: '',
        finalAnswer: '',
        followUpCount: 0,
        chatLog: [],
      },
    })

    // Update session answeredQuestions
    const currentAnswered = (session.answeredQuestions as any[]) || []
    const updatedAnswered = [
      ...currentAnswered,
      {
        questionId,
        questionText: questionText || '',
        answer: '',
        skipped: true,
        skippedReason: 'user',
      },
    ]

    await payload.update({
      collection: 'sessions',
      id: session.id,
      data: {
        answeredQuestions: updatedAnswered,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Skip error:', error)
    return NextResponse.json(
      { error: 'Failed to skip question' },
      { status: 500 }
    )
  }
}
