'use client'

import React from 'react'

export function CompletionScreen() {
  return (
    <div className="chat-page">
      <div className="completion-container">
        <div className="completion-icon">✓</div>
        <h1>Thank You!</h1>
        <p>
          Your responses have been recorded. We appreciate your time and 
          thoughtful answers.
        </p>
      </div>
      <style jsx>{`
        .chat-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem;
        }
        .completion-container {
          text-align: center;
          max-width: 400px;
        }
        .completion-icon {
          width: 80px;
          height: 80px;
          background: var(--neon-lime);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          color: var(--void-black);
          margin: 0 auto 1.5rem;
        }
        h1 {
          margin-bottom: 1rem;
        }
        p {
          color: var(--text-secondary);
        }
      `}</style>
    </div>
  )
}
