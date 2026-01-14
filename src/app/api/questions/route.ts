import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const surveyId = searchParams.get('survey')

    if (!surveyId) {
      return NextResponse.json({ error: 'Survey ID required' }, { status: 400 })
    }

    const payload = await getPayload({ config: configPromise })

    // Fetch all questions for this survey
    const questions = await payload.find({
      collection: 'questions',
      where: { survey: { equals: surveyId } },
      sort: 'order',
      limit: 100,
    })

    return NextResponse.json(questions)
  } catch (error) {
    console.error('Questions fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch questions' },
      { status: 500 }
    )
  }
}
