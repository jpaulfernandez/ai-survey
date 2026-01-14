import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { sessionId, questionId } = body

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
        question: questionId,
        skipped: true,
        originalAnswer: null,
        finalAnswer: null,
        followUpCount: 0,
        chatLog: [],
      },
    })

    // Update session to move to next question
    const currentIndex = session.currentQuestionIndex || 0
    await payload.update({
      collection: 'sessions',
      id: session.id,
      data: {
        currentQuestionIndex: currentIndex + 1,
        followUpCount: 0,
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
