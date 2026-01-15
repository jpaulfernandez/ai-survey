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

  // Get question count
  const questionSet = survey.questionSet as any
  const questionCount = questionSet?.questions?.length || 0

  return (
    <div className="survey-page">
      {/* Header with close and help buttons */}
      <header className="page-header">
        <button className="icon-btn icon-btn-outlined" aria-label="Close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <button className="icon-btn icon-btn-outlined" aria-label="Help">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <path d="M12 17h.01" />
          </svg>
        </button>
      </header>

      <div className="landing-container">
        {/* Animated Mascot Avatar */}
        <div className="mascot-wrapper">
          <div className="mascot-avatar">
            <div className="blob blob-1"></div>
            <div className="blob blob-2"></div>
            <div className="blob blob-3"></div>
          </div>
          <div className="sparkle sparkle-1">✦</div>
          <div className="sparkle sparkle-2">✦</div>
        </div>

        {/* Greeting */}
        <h1 className="landing-title">Hi! I&apos;m your AI companion.</h1>
        <p className="landing-subtitle">Your AI survey companion</p>

        {/* AI Message Card */}
        <div className="welcome-card">
          <span className="card-label">AI ASSISTANT</span>
          <p className="welcome-message">
            Ready to share your thoughts? I&apos;ve got{' '}
            <strong className="highlight">{questionCount} quick questions</strong>{' '}
            to help us shape the future of this project.
          </p>
        </div>

        {/* Time Estimate */}
        <div className="time-badge">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
          <span>Takes about 2 minutes</span>
        </div>

        {/* Start Button */}
        <button 
          className="btn-primary start-button"
          onClick={handleStartClick}
          disabled={isStarting}
        >
          {isStarting ? 'Starting...' : 'Start Survey'}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>

        {/* Privacy Link */}
        <p className="privacy-text">
          By starting, you agree to our{' '}
          <a href="#" className="link-text link-text-underline">Privacy Policy</a>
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
          flex-direction: column;
          align-items: center;
          background: var(--gradient-page);
          padding: var(--space-6);
          position: relative;
        }

        .page-header {
          position: absolute;
          top: var(--space-6);
          left: var(--space-6);
          right: var(--space-6);
          display: flex;
          justify-content: space-between;
        }

        .landing-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          max-width: 380px;
          margin-top: var(--space-16);
          padding-top: var(--space-8);
        }

        /* Mascot Avatar with Blobs */
        .mascot-wrapper {
          position: relative;
          width: 120px;
          height: 120px;
          margin-bottom: var(--space-8);
        }

        .mascot-avatar {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: 
            radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4) 0%, transparent 50%),
            linear-gradient(180deg, #F9FAFB 0%, #E5E7EB 100%);
          box-shadow: 
            var(--shadow-lg),
            inset 0 -2px 10px rgba(0,0,0,0.1);
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
        }

        .blob {
          position: absolute;
          border-radius: 50%;
          filter: blur(1px);
        }

        .blob-1 {
          width: 45px;
          height: 45px;
          background: linear-gradient(135deg, #FDA4AF 0%, #F472B6 100%);
          top: 25%;
          left: 20%;
          animation: float 3s ease-in-out infinite;
        }

        .blob-2 {
          width: 35px;
          height: 35px;
          background: linear-gradient(135deg, #5EEAD4 0%, #2DD4BF 100%);
          top: 35%;
          right: 22%;
          animation: float 4s ease-in-out infinite 0.5s;
        }

        .blob-3 {
          width: 25px;
          height: 25px;
          background: linear-gradient(135deg, #C4B5FD 0%, #A78BFA 100%);
          bottom: 28%;
          left: 35%;
          animation: float 3.5s ease-in-out infinite 1s;
        }

        .sparkle {
          position: absolute;
          font-size: 12px;
          color: var(--teal-400);
          animation: pulse 2s ease-in-out infinite;
        }

        .sparkle-1 {
          top: 0;
          right: 10%;
          animation-delay: 0.3s;
        }

        .sparkle-2 {
          bottom: 20%;
          left: 5%;
          animation-delay: 0.8s;
          color: var(--coral-400);
        }

        .landing-title {
          font-size: var(--text-2xl);
          font-weight: var(--weight-bold);
          color: var(--text-primary);
          margin-bottom: var(--space-2);
          line-height: var(--leading-tight);
        }

        .landing-subtitle {
          font-size: var(--text-base);
          color: var(--text-muted);
          margin-bottom: var(--space-8);
        }

        .welcome-card {
          background: rgba(255, 255, 255, 0.85);
          backdrop-filter: blur(10px);
          border-radius: var(--radius-2xl);
          padding: var(--space-5);
          margin-bottom: var(--space-6);
          text-align: left;
          box-shadow: var(--shadow-md);
          border: 1px solid rgba(255, 255, 255, 0.5);
          width: 100%;
        }

        .card-label {
          font-size: var(--text-xs);
          font-weight: var(--weight-semibold);
          color: var(--text-muted);
          letter-spacing: var(--tracking-wider);
          display: block;
          margin-bottom: var(--space-3);
        }

        .welcome-message {
          font-size: var(--text-base);
          color: var(--text-secondary);
          line-height: var(--leading-relaxed);
          margin: 0;
        }

        .highlight {
          color: var(--teal-600);
          font-weight: var(--weight-semibold);
        }

        .time-badge {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          color: var(--text-muted);
          font-size: var(--text-sm);
          margin-bottom: var(--space-6);
        }

        .start-button {
          width: 100%;
          max-width: 280px;
          padding: var(--space-4) var(--space-6);
          font-size: var(--text-base);
          margin-bottom: var(--space-4);
        }

        .privacy-text {
          font-size: var(--text-sm);
          color: var(--text-muted);
        }

        /* Consent Modal */
        .consent-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-4);
          z-index: 100;
        }

        .consent-modal {
          max-width: 420px;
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
          color: var(--teal-600);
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
          line-height: var(--leading-relaxed);
        }

        .consent-actions {
          display: flex;
          gap: var(--space-3);
        }

        .consent-actions button {
          flex: 1;
        }

        /* Mobile responsiveness */
        @media (max-width: 480px) {
          .survey-page {
            padding: var(--space-4);
          }

          .page-header {
            top: var(--space-4);
            left: var(--space-4);
            right: var(--space-4);
          }

          .landing-container {
            margin-top: var(--space-12);
          }

          .mascot-wrapper {
            width: 100px;
            height: 100px;
          }

          .blob-1 {
            width: 38px;
            height: 38px;
          }

          .blob-2 {
            width: 28px;
            height: 28px;
          }

          .blob-3 {
            width: 20px;
            height: 20px;
          }

          .landing-title {
            font-size: var(--text-xl);
          }

          .consent-actions {
            flex-direction: column;
          }
        }

        @keyframes float {
          0%, 100% {
            transform: translateY(0) scale(1);
          }
          50% {
            transform: translateY(-8px) scale(1.05);
          }
        }
      `}</style>
    </div>
  )
}
