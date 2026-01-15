import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

interface RouteParams {
  params: Promise<{ sessionId: string }>
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { sessionId } = await params

    const payload = await getPayload({ config: configPromise })

    // Find the session
    const sessions = await payload.find({
      collection: 'sessions',
      where: { sessionId: { equals: sessionId } },
      limit: 1,
    })

    if (sessions.docs.length === 0) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 })
    }

    const session = sessions.docs[0]

    // Get all responses for this session to calculate quality
    const responses = await payload.find({
      collection: 'responses',
      where: { session: { equals: session.id } },
      limit: 100,
    })

    // Calculate quality tag based on word counts
    let totalWordCount = 0
    let openEndedCount = 0
    let skipCount = 0

    for (const response of responses.docs) {
      if (response.skipped) {
        skipCount++
      } else if (response.wordCount) {
        totalWordCount += response.wordCount
        openEndedCount++
      }
    }

    const avgWordCount = openEndedCount > 0 ? totalWordCount / openEndedCount : 0
    
    let qualityTag: 'high' | 'medium' | 'low' = 'medium'
    if (skipCount >= 2 || avgWordCount < 10) {
      qualityTag = 'low'
    } else if (avgWordCount > 30) {
      qualityTag = 'high'
    }

    // Update session status to completed
    await payload.update({
      collection: 'sessions',
      id: session.id,
      data: {
        status: 'completed',
        completedAt: new Date().toISOString(),
        qualityTag,
      },
    })

    return NextResponse.json({ 
      success: true, 
      qualityTag,
      avgWordCount: Math.round(avgWordCount),
    })
  } catch (error) {
    console.error('Session complete error:', error)
    return NextResponse.json(
      { error: 'Failed to complete session' },
      { status: 500 }
    )
  }
}
