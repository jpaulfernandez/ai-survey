import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { survey, consentGiven, consentTimestamp } = body

    if (!survey) {
      return NextResponse.json({ error: 'Survey ID required' }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    // Create a new session
    const session = await payload.create({
      collection: 'sessions',
      draft: false,
      data: {
        survey,
        consentGiven: consentGiven || false,
        consentTimestamp: consentTimestamp || null,
        status: 'in_progress',
        currentQuestionIndex: 0,
        currentQuestionId: null,
        answeredQuestions: [],
        followUpCount: 0,
      },
    })

    return NextResponse.json({ doc: session })
  } catch (error) {
    console.error('Session creation error:', error)
    return NextResponse.json(
      { error: 'Failed to create session' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('sessionId')

    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID required' }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      depth: 2,
      limit: 1,
    })

    if (sessions.docs.length === 0) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    return NextResponse.json({ doc: sessions.docs[0] })
  } catch (error) {
    console.error('Session fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch session' },
      { status: 500 }
    )
  }
}
