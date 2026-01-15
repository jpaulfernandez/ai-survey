'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Survey } from '@/payload-types'

interface SurveyLandingProps {
  survey: Survey
}

export function SurveyLanding({ survey }: SurveyLandingProps) {
  const [isStarting, setIsStarting] = useState(false)
  const [showConsent, setShowConsent] = useState(false)
  const router = useRouter()

  const handleStartClick = () => {
    setShowConsent(true)
  }

  const handleConsent = async (agreed: boolean) => {
    if (!agreed) {
      setShowConsent(false)
      return
    }

    setIsStarting(true)
    
    try {
      // Create a new session
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          survey: survey.id,
          consentGiven: true,
          consentTimestamp: new Date().toISOString(),
        }),
      })
      
      if (!response.ok) throw new Error('Failed to create session')
      
      const session = await response.json()
      
      // Store session ID and redirect to chat
      localStorage.setItem('sessionId', session.doc.sessionId)
      router.push(`/survey/${survey.slug}/chat?session=${session.doc.sessionId}`)
    } catch (error) {
      console.error('Failed to start session:', error)
      setIsStarting(false)
    }
  }

  return (
    <div className="survey-page">
      <div className="landing-container">
        {/* Logo/Icon */}
        <div className="landing-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </div>

        {/* Title & Description */}
        <h1 className="landing-title">{survey.title}</h1>
        {survey.description && (
          <p className="landing-description">{survey.description}</p>
        )}

        {/* AI Disclosure */}
        <div className="ai-disclosure">
          <div className="ai-disclosure-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" />
              <path d="M12 8h.01" />
            </svg>
          </div>
          <p>
            This interview is conducted by an <strong>AI assistant</strong>. 
            Your responses help researchers understand your experiences better.
          </p>
        </div>

        {/* Interview Rules */}
        <div className="interview-rules">
          <label>Interview Guidelines</label>
          <ul>
            <li>There are no right or wrong answers</li>
            <li>Answer honestly based on your experience</li>
            <li>You can skip optional questions</li>
            <li>Your responses are reviewed by researchers</li>
          </ul>
        </div>

        {/* Start Button */}
        <button 
          className="btn-primary start-button"
          onClick={handleStartClick}
          disabled={isStarting}
        >
          {isStarting ? 'Starting...' : 'Start Interview'}
        </button>

        {/* Question Count */}
        <p className="question-count">
          {(() => {
            const qs = survey.questionSet as any
            const count = qs?.questions?.length || 0
            return `${count} questions`
          })()} • Approx 5-10 minutes
        </p>
      </div>

      {/* Consent Modal */}
      {showConsent && (
        <div className="consent-overlay">
          <div className="consent-modal card-glass">
            <h2>Before We Begin</h2>
            
            <div className="consent-content">
              <h3>AI-Powered Interview</h3>
              <p>
                You will be having a conversation with an AI interviewer. The AI will ask 
                follow-up questions to better understand your responses.
              </p>

              <h3>Data Collection</h3>
              <p>
                Your responses will be recorded and reviewed by the research team. 
                All conversations are stored securely.
              </p>

              <h3>Your Rights</h3>
              <p>
                You can skip optional questions and end the interview at any time 
                by closing this page.
              </p>
            </div>

            <div className="consent-actions">
              <button 
                className="btn-secondary"
                onClick={() => handleConsent(false)}
              >
                I Do Not Agree
              </button>
              <button 
                className="btn-primary"
                onClick={() => handleConsent(true)}
                disabled={isStarting}
              >
                {isStarting ? 'Starting...' : 'I Agree & Continue'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .survey-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-8);
          background: var(--paper-white);
        }

        .landing-container {
          text-align: center;
          max-width: 480px;
        }

        .landing-icon {
          display: inline-flex;
          padding: var(--space-4);
          background: var(--orange-100);
          border-radius: var(--radius-xl);
          color: var(--primary);
          margin-bottom: var(--space-6);
        }

        .landing-title {
          font-size: var(--text-2xl);
          color: var(--text-primary);
          margin-bottom: var(--space-4);
        }

        .landing-description {
          color: var(--text-secondary);
          margin-bottom: var(--space-8);
        }

        .ai-disclosure {
          display: flex;
          gap: var(--space-3);
          background: var(--gray-100);
          border-radius: var(--radius-lg);
          padding: var(--space-4);
          margin-bottom: var(--space-6);
          text-align: left;
          border: 1px solid var(--border-light);
        }

        .ai-disclosure-icon {
          color: var(--primary);
          flex-shrink: 0;
        }

        .ai-disclosure p {
          font-size: var(--text-sm);
          color: var(--text-secondary);
        }

        .ai-disclosure strong {
          color: var(--primary);
        }

        .interview-rules {
          text-align: left;
          margin-bottom: var(--space-8);
        }

        .interview-rules label {
          display: block;
          margin-bottom: var(--space-3);
        }

        .interview-rules ul {
          list-style: none;
        }

        .interview-rules li {
          padding: var(--space-2) 0;
          padding-left: var(--space-6);
          position: relative;
          color: var(--text-secondary);
          font-size: var(--text-sm);
        }

        .interview-rules li::before {
          content: '✓';
          position: absolute;
          left: 0;
          color: var(--primary);
          font-weight: var(--weight-bold);
        }

        .start-button {
          width: 100%;
          padding: var(--space-4);
          font-size: var(--text-base);
        }

        .question-count {
          margin-top: var(--space-4);
          font-size: var(--text-sm);
          color: var(--text-muted);
        }

        /* Consent Modal */
        .consent-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-4);
          z-index: 100;
        }

        .consent-modal {
          max-width: 480px;
          width: 100%;
          animation: slideIn 0.3s ease-out;
        }

        .consent-modal h2 {
          font-size: var(--text-xl);
          margin-bottom: var(--space-6);
          text-align: center;
          color: var(--text-primary);
        }

        .consent-content {
          margin-bottom: var(--space-6);
        }

        .consent-content h3 {
          font-size: var(--text-sm);
          color: var(--primary);
          margin-bottom: var(--space-2);
          margin-top: var(--space-4);
          font-weight: var(--weight-semibold);
        }

        .consent-content h3:first-child {
          margin-top: 0;
        }

        .consent-content p {
          font-size: var(--text-sm);
          color: var(--text-secondary);
        }

        .consent-actions {
          display: flex;
          gap: var(--space-4);
        }

        .consent-actions button {
          flex: 1;
        }

        @keyframes slideIn {
          from {
            transform: translateY(16px);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  )
}
