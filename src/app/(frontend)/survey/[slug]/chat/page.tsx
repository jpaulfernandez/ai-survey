import React from 'react'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { ChatInterface } from './ChatInterface'
import { CompletionScreen } from './CompletionScreen'

interface ChatPageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ session?: string }>
}

async function getSurveyAndSession(slug: string, sessionId: string) {
  const payload = await getPayload({ config: configPromise })
  
  // Get survey
  const surveys = await payload.find({
    collection: 'surveys',
    where: { slug: { equals: slug } },
    depth: 2,
    limit: 1,
  })
  
  const survey = surveys.docs[0]
  if (!survey) return { survey: null, session: null }
  
  // Get session
  const sessions = await payload.find({
    collection: 'sessions',
    where: { sessionId: { equals: sessionId } },
    limit: 1,
  })
  
  const session = sessions.docs[0]
  
  // Validate session belongs to this survey
  if (session) {
    const surveyId = typeof session.survey === 'object' ? session.survey.id : session.survey
    if (surveyId !== survey.id) {
      return { survey, session: null }
    }
  }
  
  return { survey, session }
}

export default async function ChatPage({ params, searchParams }: ChatPageProps) {
  const { slug } = await params
  const { session: sessionId } = await searchParams
  
  if (!sessionId) {
    redirect(`/survey/${slug}`)
  }
  
  const { survey, session } = await getSurveyAndSession(slug, sessionId)
  
  if (!survey) {
    notFound()
  }
  
  if (!session) {
    redirect(`/survey/${slug}`)
  }
  
  // If session is completed, show thank you page
  if (session.status === 'completed') {
    return <CompletionScreen />
  }
  
  return (
    <ChatInterface 
      survey={survey}
      session={session}
      sessionId={sessionId}
    />
  )
}

export async function generateMetadata({ params }: ChatPageProps) {
  const { slug } = await params
  
  return {
    title: `Interview in Progress`,
    description: 'AI-Assisted Interview',
  }
}
