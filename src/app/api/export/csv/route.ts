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

    // Get survey with question set
    const survey = await payload.findByID({
      collection: 'surveys',
      id: Number(surveyId),
      depth: 2,
    })

    if (!survey) {
      return NextResponse.json({ error: 'Survey not found' }, { status: 404 })
    }

    // Get questions from question set
    const questionSet = survey.questionSet as any
    const questions = questionSet?.questions || []

    // Build question lookup map by questionId
    const questionMap = new Map<string, { text: string; order: number; category: string }>()
    questions.forEach((q: any, idx: number) => {
      questionMap.set(q.questionId, {
        text: q.text,
        order: idx + 1,
        category: q.category,
      })
    })

    // Get all sessions for this survey
    const sessions = await payload.find({
      collection: 'sessions',
      where: { survey: { equals: surveyId } },
      depth: 0,
      limit: 1000,
    })

    // Get all responses
    const responses = await payload.find({
      collection: 'responses',
      where: {
        session: {
          in: sessions.docs.map(s => s.id),
        },
      },
      depth: 0,
      limit: 10000,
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
      'SkippedReason',
      'SubmittedAt',
    ].map(escapeCSV).join(','))

    // Data rows
    for (const session of sessions.docs) {
      const sessionResponses = responses.docs.filter(r => {
        const sId = typeof r.session === 'object' ? r.session.id : r.session
        return sId === session.id
      })

      for (const response of sessionResponses) {
        const questionInfo = questionMap.get(response.questionId) || {
          text: response.questionText || '',
          order: 0,
          category: '',
        }

        csvRows.push([
          session.sessionId || '',
          session.respondentEmail || '',
          session.status || '',
          session.qualityTag || '',
          response.questionId || '',
          questionInfo.order.toString(),
          response.questionText || questionInfo.text,
          questionInfo.category,
          response.originalAnswer || '',
          response.finalAnswer || '',
          response.followUpCount?.toString() || '0',
          response.wordCount?.toString() || '0',
          response.skipped ? 'Yes' : 'No',
          response.skippedReason || '',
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
