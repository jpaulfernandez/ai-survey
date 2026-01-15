import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import type { Where } from 'payload'
import config from '@/payload.config'

export async function GET(request: NextRequest) {
  try {
    const payloadConfig = await config
    const payload = await getPayload({ config: payloadConfig })

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')

    const whereClause: Where = {}
    if (status) {
      whereClause.status = { equals: status }
    }

    const surveys = await payload.find({
      collection: 'surveys',
      where: whereClause,
      sort: '-createdAt',
      limit: 100,
    })

    return NextResponse.json(surveys)
  } catch (error) {
    console.error('Error fetching surveys:', error)
    return NextResponse.json(
      { error: 'Failed to fetch surveys' },
      { status: 500 }
    )
  }
}

