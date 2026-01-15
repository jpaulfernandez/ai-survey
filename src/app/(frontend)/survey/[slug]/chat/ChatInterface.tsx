'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import type { Survey, Session } from '@/payload-types'

interface Message {
  role: 'ai' | 'user'
  content: string
  timestamp: Date
}

interface AnsweredQuestion {
  questionId: string
  questionText: string
  answer: string
  skipped: boolean
  skippedReason?: 'dependency' | 'user'
}

interface SurveyState {
  currentQuestionId: string | null
  answeredQuestions: AnsweredQuestion[]
  isComplete: boolean
}

interface ChatInterfaceProps {
  survey: Survey
  session: Session
  sessionId: string
}

export function ChatInterface({ survey, session, sessionId }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isInitializing, setIsInitializing] = useState(true)
  const [surveyState, setSurveyState] = useState<SurveyState>({
    currentQuestionId: null,
    answeredQuestions: [],
    isComplete: false,
  })
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasInitialized = useRef(false)

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Initialize interview - AI gives first message
  const initializeInterview = useCallback(async () => {
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          surveyId: survey.id,
          isInitial: true,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to start interview')
      }

      setMessages([{
        role: 'ai',
        content: data.message,
        timestamp: new Date(),
      }])

      setSurveyState({
        currentQuestionId: data.currentQuestionId,
        answeredQuestions: data.answeredQuestions || [],
        isComplete: data.isComplete,
      })
    } catch (error) {
      console.error('Failed to initialize interview:', error)
      setMessages([{
        role: 'ai',
        content: 'I apologize, but I encountered an issue starting the interview. Please refresh the page to try again.',
        timestamp: new Date(),
      }])
    } finally {
      setIsInitializing(false)
    }
  }, [sessionId, survey.id])

  // Load existing session or start fresh
  useEffect(() => {
    if (hasInitialized.current) return
    hasInitialized.current = true

    const loadSession = async () => {
      // Check if session has existing answered questions
      const existingAnswers = session.answeredQuestions as AnsweredQuestion[] | null
      
      if (existingAnswers && existingAnswers.length > 0) {
        // Resume session - load history
        try {
          const response = await fetch(`/api/sessions/${sessionId}/history`)
          if (response.ok) {
            const data = await response.json()
            if (data.messages && data.messages.length > 0) {
              setMessages(data.messages.map((m: { role: string; content: string; timestamp: string }) => ({
                role: m.role as 'ai' | 'user',
                content: m.content,
                timestamp: new Date(m.timestamp),
              })))
              setSurveyState({
                currentQuestionId: session.currentQuestionId as string | null,
                answeredQuestions: existingAnswers,
                isComplete: session.status === 'completed',
              })
              setIsInitializing(false)
              return
            }
          }
        } catch (error) {
          console.error('Failed to load session history:', error)
        }
      }
      
      // Fresh start or failed to load history
      await initializeInterview()
    }

    loadSession()
  }, [session, sessionId, initializeInterview])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || surveyState.isComplete) return

    const userMessage = inputValue.trim()
    
    // Input length validation
    if (userMessage.length > 2000) {
      setMessages(prev => [...prev, {
        role: 'ai',
        content: "Your response is quite long! Please try to keep it under 2000 characters.",
        timestamp: new Date(),
      }])
      return
    }

    setInputValue('')
    setIsLoading(true)

    // Add user message
    setMessages(prev => [...prev, {
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
    }])

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          surveyId: survey.id,
          message: userMessage,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Chat failed')
      }

      // Add AI response
      setMessages(prev => [...prev, {
        role: 'ai',
        content: data.message,
        timestamp: new Date(),
      }])

      // Update survey state
      setSurveyState({
        currentQuestionId: data.currentQuestionId,
        answeredQuestions: data.answeredQuestions || [],
        isComplete: data.isComplete,
      })
    } catch (error) {
      console.error('Chat error:', error)
      setMessages(prev => [...prev, {
        role: 'ai',
        content: error instanceof Error 
          ? error.message 
          : "I apologize, but I encountered an issue. Please try again.",
        timestamp: new Date(),
      }])
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  // Calculate progress
  const questionSet = survey.questionSet as any
  const totalQuestions = questionSet?.questions?.length || 0
  const answeredCount = surveyState.answeredQuestions.filter(q => !q.skipped).length

  return (
    <div className="chat-container">
      {/* Header */}
      <header className="chat-header">
        <div className="header-content">
          <h1>{survey.title}</h1>
          {totalQuestions > 0 && (
            <span className="question-progress">
              {answeredCount} of {totalQuestions} answered
            </span>
          )}
        </div>
      </header>

      {/* Messages */}
      <div className="messages-container">
        {isInitializing ? (
          <div className="loading-history">
            <div className="typing-indicator">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
            </div>
            <p>Starting interview...</p>
          </div>
        ) : (
          <>
            {messages.map((message, index) => (
              <div 
                key={index} 
                className={`message ${message.role === 'ai' ? 'message-ai' : 'message-user'}`}
              >
                {message.role === 'ai' && (
                  <div className="avatar">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </div>
                )}
                <div className={message.role === 'ai' ? 'chat-bubble-ai' : 'chat-bubble-user'}>
                  {message.content}
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="message message-ai">
                <div className="avatar">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <div className="chat-bubble-ai">
                  <div className="typing-indicator">
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      {!surveyState.isComplete && (
        <div className="input-container">
          <div className="input-wrapper">
            <textarea
              ref={inputRef}
              className="input-glass message-input"
              placeholder="Type your response..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || isInitializing}
              rows={1}
            />
            <button 
              className="btn-primary send-button"
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isLoading || isInitializing}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13" />
                <path d="M22 2L15 22L11 13L2 9L22 2Z" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Completion Message */}
      {surveyState.isComplete && (
        <div className="completion-banner">
          <p>✓ Interview Complete - Thank you for your participation!</p>
        </div>
      )}

      <style jsx>{`
        .chat-container {
          display: flex;
          flex-direction: column;
          height: 100vh;
          max-width: 768px;
          margin: 0 auto;
          background: var(--paper-white);
        }

        .chat-header {
          padding: var(--space-4) var(--space-6);
          border-bottom: 1px solid var(--border-light);
          background: var(--surface);
        }

        .header-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .chat-header h1 {
          font-size: var(--text-lg);
          font-weight: var(--weight-semibold);
          color: var(--text-primary);
        }

        .question-progress {
          font-size: var(--text-sm);
          color: var(--text-secondary);
          background: var(--gray-100);
          padding: var(--space-1) var(--space-3);
          border-radius: var(--radius-full);
          font-weight: var(--weight-medium);
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: var(--space-6);
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
          background: var(--paper-white);
        }

        .message {
          display: flex;
          gap: var(--space-3);
          align-items: flex-start;
        }

        .message-user {
          justify-content: flex-end;
        }

        .avatar {
          width: 36px;
          height: 36px;
          background: var(--orange-100);
          border-radius: var(--radius-lg);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--primary);
          flex-shrink: 0;
        }

        .input-container {
          padding: var(--space-4) var(--space-6);
          border-top: 1px solid var(--border-light);
          background: var(--surface);
        }

        .input-wrapper {
          display: flex;
          gap: var(--space-3);
          align-items: flex-end;
        }

        .message-input {
          flex: 1;
          resize: none;
          min-height: 48px;
          max-height: 120px;
        }

        .send-button {
          width: 48px;
          height: 48px;
          padding: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border-radius: var(--radius-lg);
        }

        .loading-history {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          gap: var(--space-4);
        }

        .loading-history p {
          color: var(--text-secondary);
          font-size: var(--text-sm);
        }

        .completion-banner {
          padding: var(--space-4) var(--space-6);
          background: var(--green-50, #f0fdf4);
          border-top: 1px solid var(--green-200, #bbf7d0);
          text-align: center;
        }

        .completion-banner p {
          color: var(--green-700, #15803d);
          font-weight: var(--weight-medium);
        }

        /* Mobile responsiveness */
        @media (max-width: 640px) {
          .chat-header {
            padding: var(--space-3) var(--space-4);
          }

          .header-content {
            flex-direction: column;
            gap: var(--space-2);
            align-items: flex-start;
          }

          .chat-header h1 {
            font-size: var(--text-base);
          }

          .messages-container {
            padding: var(--space-4);
          }

          .input-container {
            padding: var(--space-3) var(--space-4);
          }

          .message-input {
            min-height: 44px;
          }

          .send-button {
            width: 44px;
            height: 44px;
          }
        }
      `}</style>
    </div>
  )
}
