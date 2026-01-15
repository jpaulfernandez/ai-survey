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

    // Get all sessions for this survey
    const sessions = await payload.find({
      collection: 'sessions',
      where: { survey: { equals: surveyId } },
      depth: 0,
      limit: 1000,
    })

    // Get all responses with question data
    const responses = await payload.find({
      collection: 'responses',
      where: {
        session: {
          in: sessions.docs.map(s => s.id),
        },
      },
      depth: 1,
      limit: 10000,
    })

    // Get questions for this survey
    const questions = await payload.find({
      collection: 'questions',
      where: { survey: { equals: surveyId } },
      sort: 'order',
      limit: 100,
    })

    // Build CSV rows
    const csvRows: string[] = []
    
    // Header
    csvRows.push([
      'SessionId',
      'RespondentEmail',
      'Status',
      'QualityTag',
      'QuestionId',
      'QuestionOrder',
      'QuestionText',
      'QuestionCategory',
      'OriginalAnswer',
      'FinalAnswer',
      'FollowUpCount',
      'WordCount',
      'Skipped',
      'SubmittedAt',
    ].map(escapeCSV).join(','))

    // Data rows
    for (const session of sessions.docs) {
      const sessionResponses = responses.docs.filter(r => {
        const sessionId = typeof r.session === 'object' ? r.session.id : r.session
        return sessionId === session.id
      })

      for (const response of sessionResponses) {
        const question = typeof response.question === 'object' 
          ? response.question 
          : questions.docs.find(q => q.id === response.question)

        csvRows.push([
          session.sessionId || '',
          session.respondentEmail || '',
          session.status || '',
          session.qualityTag || '',
          question?.id?.toString() || '',
          question?.order?.toString() || '',
          question?.text || '',
          question?.category || '',
          response.originalAnswer || '',
          response.finalAnswer || '',
          response.followUpCount?.toString() || '0',
          response.wordCount?.toString() || '0',
          response.skipped ? 'Yes' : 'No',
          response.createdAt || '',
        ].map(escapeCSV).join(','))
      }
    }

    const csvContent = csvRows.join('\n')

    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="survey-${surveyId}-responses.csv"`,
      },
    })
  } catch (error) {
    console.error('CSV export error:', error)
    return NextResponse.json(
      { error: 'Failed to export CSV' },
      { status: 500 }
    )
  }
}

function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}
