import React from 'react'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import configPromise from '@/payload.config'
import { SurveyLanding } from './SurveyLanding'

interface SurveyPageProps {
  params: Promise<{ slug: string }>
}

async function getSurvey(slug: string) {
  const payload = await getPayload({ config: configPromise })
  
  const surveys = await payload.find({
    collection: 'surveys',
    where: {
      slug: { equals: slug },
    },
    depth: 2, // Include questions
    limit: 1,
  })
  
  return surveys.docs[0] || null
}

export default async function SurveyPage({ params }: SurveyPageProps) {
  const { slug } = await params
  const survey = await getSurvey(slug)
  
  if (!survey) {
    notFound()
  }
  
  // Handle closed surveys
  if (survey.status === 'closed') {
    return (
      <div className="survey-page">
        <div className="card-glass" style={{ textAlign: 'center', maxWidth: '500px', margin: '0 auto' }}>
          <h1 style={{ fontSize: 'var(--text-2xl)', marginBottom: '1rem' }}>Survey Closed</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            This survey is no longer accepting responses. Thank you for your interest.
          </p>
        </div>
      </div>
    )
  }
  
  // Handle draft surveys (not published)
  if (survey.status === 'draft') {
    return (
      <div className="survey-page">
        <div className="card-glass" style={{ textAlign: 'center', maxWidth: '500px', margin: '0 auto' }}>
          <h1 style={{ fontSize: 'var(--text-2xl)', marginBottom: '1rem' }}>Survey Not Available</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            This survey is not yet available. Please check back later.
          </p>
        </div>
      </div>
    )
  }
  
  return <SurveyLanding survey={survey} />
}

export async function generateMetadata({ params }: SurveyPageProps) {
  const { slug } = await params
  const survey = await getSurvey(slug)
  
  if (!survey) {
    return { title: 'Survey Not Found' }
  }
  
  return {
    title: survey.title,
    description: survey.description || 'AI-Assisted Interview Survey',
  }
}
