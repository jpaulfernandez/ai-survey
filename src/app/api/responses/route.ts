import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import type { Where } from 'payload'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get('session')
    const depth = parseInt(searchParams.get('depth') || '0')

    const payload = await getPayload({ config: configPromise })

    const where: Where = sessionId 
      ? { session: { equals: sessionId } }
      : {}

    const responses = await payload.find({
      collection: 'responses',
      where,
      depth,
      limit: 100,
      sort: 'createdAt',
    })

    return NextResponse.json(responses)
  } catch (error) {
    console.error('Responses fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch responses' },
      { status: 500 }
    )
  }
}
