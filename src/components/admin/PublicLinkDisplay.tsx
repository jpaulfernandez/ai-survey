'use client'

import React, { useState, useEffect } from 'react'

export function PublicLinkDisplay() {
  const [surveyData, setSurveyData] = useState<any>(null)
  const [copied, setCopied] = useState(false)
  
  // Get survey data from the document
  useEffect(() => {
    // Access the document data from the global Payload admin context
    const url = window.location.pathname
    const matches = url.match(/\/admin\/collections\/surveys\/([^\/]+)/)
    
    if (matches && matches[1] !== 'create') {
      fetch(`/api/surveys/${matches[1]}`)
        .then(res => res.json())
        .then(data => setSurveyData(data))
        .catch(err => console.error('Failed to fetch survey:', err))
    }
  }, [])
  
  if (!surveyData || !surveyData.slug || surveyData.status !== 'published') {
    return null
  }
  
  const publicUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/s/${surveyData.slug}`
  
  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(publicUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  
  return (
    <div style={{
      backgroundColor: 'var(--theme-elevation-100)',
      padding: '1rem',
      borderRadius: '0.5rem',
      marginBottom: '1rem',
      border: '1px solid var(--theme-elevation-200)',
    }}>
      <div style={{ marginBottom: '0.5rem' }}>
        <strong style={{ color: 'var(--theme-success-500)' }}>✓ Published Survey</strong>
      </div>
      <div style={{
        display: 'flex',
        gap: '0.5rem',
        alignItems: 'center',
      }}>
        <input
          type="text"
          value={publicUrl}
          readOnly
          style={{
            flex: 1,
            padding: '0.5rem',
            backgroundColor: 'var(--theme-bg)',
            border: '1px solid var(--theme-elevation-300)',
            borderRadius: '0.25rem',
            fontFamily: 'monospace',
            fontSize: '0.875rem',
          }}
        />
        <button
          onClick={copyToClipboard}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: copied ? 'var(--theme-success-500)' : 'var(--theme-button-bg)',
            color: 'var(--theme-button-text)',
            border: 'none',
            borderRadius: '0.25rem',
            cursor: 'pointer',
            fontWeight: '600',
          }}
        >
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
      <div style={{ 
        marginTop: '0.5rem',
        fontSize: '0.75rem',
        color: 'var(--theme-elevation-500)',
      }}>
        Share this link with respondents to start collecting responses
      </div>
    </div>
  )
}

export default PublicLinkDisplay
