'use client'

import React, { useState, useEffect } from 'react'

interface ChatEntry {
  role: 'ai' | 'user'
  content: string
  timestamp: string
}

interface Response {
  id: number
  question: {
    id: number
    text: string
    category: string
    order: number
  }
  originalAnswer: string
  finalAnswer: string
  followUpCount: number
  skipped: boolean
  chatLog: ChatEntry[]
}

export function ChatTranscript() {
  const [responses, setResponses] = useState<Response[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get session ID from URL
    const url = window.location.pathname
    const matches = url.match(/\/admin\/collections\/sessions\/(\d+)/)
    
    if (matches && matches[1]) {
      fetchResponses(matches[1])
    } else {
      setLoading(false)
    }
  }, [])

  const fetchResponses = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/responses?session=${sessionId}&depth=1`)
      if (res.ok) {
        const data = await res.json()
        // Sort by question order
        const sorted = (data.docs || []).sort((a: Response, b: Response) => 
          (a.question?.order || 0) - (b.question?.order || 0)
        )
        setResponses(sorted)
      }
    } catch (error) {
      console.error('Failed to fetch responses:', error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return <div style={{ padding: '1rem', color: 'var(--theme-text)' }}>Loading transcript...</div>
  }

  if (responses.length === 0) {
    return <div style={{ padding: '1rem', color: 'var(--theme-text)' }}>No responses yet</div>
  }

  return (
    <div style={{
      backgroundColor: 'var(--theme-elevation-50)',
      borderRadius: '0.5rem',
      padding: '1rem',
      marginBottom: '1.5rem',
    }}>
      <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>Chat Transcript</h3>
      
      {responses.map((response, idx) => (
        <div key={response.id} style={{
          marginBottom: '1.5rem',
          paddingBottom: '1.5rem',
          borderBottom: idx < responses.length - 1 ? '1px solid var(--theme-elevation-150)' : 'none',
        }}>
          {/* Question header */}
          <div style={{
            backgroundColor: 'var(--theme-elevation-100)',
            padding: '0.75rem',
            borderRadius: '0.5rem',
            marginBottom: '0.75rem',
          }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--theme-elevation-500)', marginBottom: '0.25rem' }}>
              Question {response.question?.order || idx + 1} • {response.question?.category || 'N/A'}
            </div>
            <div style={{ fontWeight: 600 }}>{response.question?.text || 'Question not found'}</div>
          </div>

          {/* Chat log */}
          {response.chatLog && response.chatLog.length > 0 ? (
            <div style={{ marginLeft: '1rem' }}>
              {response.chatLog.map((entry, entryIdx) => (
                <div key={entryIdx} style={{
                  display: 'flex',
                  marginBottom: '0.5rem',
                }}>
                  <span style={{
                    minWidth: '50px',
                    fontWeight: 600,
                    color: entry.role === 'ai' ? 'var(--theme-success-500)' : 'var(--theme-warning-500)',
                  }}>
                    {entry.role === 'ai' ? 'AI:' : 'User:'}
                  </span>
                  <span style={{ flex: 1 }}>{entry.content}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ marginLeft: '1rem', color: 'var(--theme-elevation-400)' }}>
              {response.skipped ? 'Skipped' : response.finalAnswer || response.originalAnswer || 'No response'}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default ChatTranscript
