import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

// This endpoint can be called by a cron job to detect and mark abandoned sessions
// Sessions inactive for more than 30 minutes are marked as abandoned

export async function POST(request: NextRequest) {
  try {
    // Optional: Add a secret key for cron job authentication
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await getPayload({ config: configPromise })

    // Find sessions that are in_progress and haven't been updated in 30 minutes
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000)

    const abandonedSessions = await payload.find({
      collection: 'sessions',
      where: {
        and: [
          { status: { equals: 'in_progress' } },
          { lastActivityAt: { less_than: thirtyMinutesAgo.toISOString() } },
        ],
      },
      limit: 100,
    })

    let markedCount = 0

    for (const session of abandonedSessions.docs) {
      await payload.update({
        collection: 'sessions',
        id: session.id,
        data: {
          status: 'abandoned',
        },
      })
      markedCount++
    }

    return NextResponse.json({
      success: true,
      message: `Marked ${markedCount} sessions as abandoned`,
      sessionsProcessed: abandonedSessions.docs.length,
    })
  } catch (error) {
    console.error('Abandonment detection error:', error)
    return NextResponse.json(
      { error: 'Failed to process abandonment detection' },
      { status: 500 }
    )
  }
}

// Also allow GET for easy testing/manual triggering
export async function GET(request: NextRequest) {
  return POST(request)
}
