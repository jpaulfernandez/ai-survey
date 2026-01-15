'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import type { Survey, Session } from '@/payload-types'
import { InteractiveQuestion, type QuestionType } from '@/components/ui/InteractiveQuestion'

interface Message {
  role: 'ai' | 'user'
  content: string
  timestamp: Date
}

// Question metadata from API
interface NextQuestionMeta {
  id: string
  text: string
  type: QuestionType
  options?: { label: string; value: string }[]
  required: boolean
}

// Progress from API
interface ProgressMeta {
  current: number
  total: number
  answered: number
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
  nextQuestion: NextQuestionMeta | null
  progress: ProgressMeta | null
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
    nextQuestion: null,
    progress: null,
  })
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasInitialized = useRef(false)

  // Scroll to bottom when messages change, then restore focus
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    // Restore focus after scroll completes
    const timer = setTimeout(() => {
      inputRef.current?.focus()
    }, 100)
    return () => clearTimeout(timer)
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

      // Display greeting as first message
      const initialMessages: Message[] = [{
        role: 'ai',
        content: data.message,
        timestamp: new Date(),
      }]

      // Display first question as a separate message bubble
      if (data.nextQuestion?.text) {
        initialMessages.push({
          role: 'ai',
          content: data.nextQuestion.text,
          timestamp: new Date(),
        })
      }

      setMessages(initialMessages)

      setSurveyState({
        currentQuestionId: data.currentQuestionId,
        answeredQuestions: data.answeredQuestions || [],
        isComplete: data.isComplete,
        nextQuestion: data.nextQuestion || null,
        progress: data.progress || null,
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
                nextQuestion: null, // Will need to re-fetch on resume
                progress: null,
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
        nextQuestion: data.nextQuestion || null,
        progress: data.progress || null,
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

  // Handle interactive UI answer (button click)
  const handleInteractiveAnswer = async (answer: string | string[]) => {
    if (isLoading || surveyState.isComplete) return
    
    setIsLoading(true)
    
    // Add user message showing what they selected
    const displayAnswer = Array.isArray(answer) ? answer.join(', ') : answer
    setMessages(prev => [...prev, {
      role: 'user',
      content: displayAnswer,
      timestamp: new Date(),
    }])

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          surveyId: survey.id,
          messageType: 'button_click',
          selectedOption: answer,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to record answer')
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
        nextQuestion: data.nextQuestion || null,
        progress: data.progress || null,
      })
    } catch (error) {
      console.error('Interactive answer error:', error)
      setMessages(prev => [...prev, {
        role: 'ai',
        content: "I encountered an issue recording your answer. Please try again.",
        timestamp: new Date(),
      }])
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  // Handle skip button click
  const handleSkip = async () => {
    if (isLoading || surveyState.isComplete) return
    
    setIsLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          surveyId: survey.id,
          messageType: 'skip',
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to skip')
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
        nextQuestion: data.nextQuestion || null,
        progress: data.progress || null,
      })
    } catch (error) {
      console.error('Skip error:', error)
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  // Calculate progress - show percentage, accounting for skipped questions
  const progress = surveyState.progress
  const questionSet = survey.questionSet as any
  const totalQuestions = progress?.total || questionSet?.questions?.length || 0
  const answeredCount = progress?.answered || surveyState.answeredQuestions.filter(q => !q.skipped).length
  // Include skipped questions in progress calculation
  const skippedCount = surveyState.answeredQuestions.filter(q => q.skipped).length
  const effectiveTotal = Math.max(totalQuestions - skippedCount, 1)
  const progressPercent = surveyState.isComplete ? 100 : Math.min(Math.round((answeredCount / effectiveTotal) * 100), 99)

  return (
    <div className="chat-container">
      {/* Header */}
      <header className="chat-header">
        <button className="back-button" onClick={() => window.history.back()} aria-label="Go back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        
        <div className="header-center">
          <span className="session-badge">Session Active</span>
          <h1 className="survey-title">{survey.title}</h1>
        </div>

        <button className="icon-btn" aria-label="More options">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </header>

      {/* Progress Bar */}
      {totalQuestions > 0 && (
        <div className="progress-section">
          <div className="session-progress">
            <div className="progress-labels">
              <span>Session Progress</span>
              <span className="question-count">{progressPercent}% complete</span>
            </div>
            <div className="session-progress-bar">
              <div 
                className="session-progress-fill" 
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="messages-container">
        {isInitializing ? (
          <div className="loading-state">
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
                  <div className="message-meta">
                    <div className="avatar-ai">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                        <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                        <circle cx="7.5" cy="14.5" r="1.5" fill="white" />
                        <circle cx="16.5" cy="14.5" r="1.5" fill="white" />
                      </svg>
                    </div>
                    <span className="sender-label">AI Assistant</span>
                  </div>
                )}
                <div className={message.role === 'ai' ? 'chat-bubble-ai' : 'chat-bubble-user'}>
                  {message.content}
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="message message-ai">
                <div className="message-meta">
                  <div className="avatar-ai">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                      <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                      <circle cx="7.5" cy="14.5" r="1.5" fill="white" />
                      <circle cx="16.5" cy="14.5" r="1.5" fill="white" />
                    </svg>
                  </div>
                  <span className="sender-label">AI Assistant</span>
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

            {/* Interactive Question UI */}
            {!isLoading && !surveyState.isComplete && surveyState.nextQuestion && (
              <div className="interactive-container animate-in">
                <InteractiveQuestion
                  questionType={surveyState.nextQuestion.type}
                  options={surveyState.nextQuestion.options}
                  onAnswer={handleInteractiveAnswer}
                  disabled={isLoading}
                />
              </div>
            )}
          </>
        )
      }
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      {!surveyState.isComplete && (
        <div className="input-container">
          {/* Skip Button (Conditional) */}
          {!surveyState.nextQuestion?.required && !isLoading && !isInitializing && (
            <button 
              className="skip-btn animate-in" 
              onClick={handleSkip}
              title="Skip this optional question"
            >
              Skip this question
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          )}

          <div className="input-wrapper">
            <div className="input-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <textarea
              ref={inputRef}
              className="message-input"
              placeholder="Type your own response..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || isInitializing}
              rows={1}
            />
            <button className="mic-button" aria-label="Voice input">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            </button>
            <button 
              className="send-button"
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isLoading || isInitializing}
              aria-label="Send message"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
          <div className="completion-icon">✓</div>
          <p>Survey Complete!</p>
          <span>Thank you for your participation</span>
        </div>
      )}

      <style jsx>{`
        .chat-container {
          display: flex;
          flex-direction: column;
          height: 100vh;
          max-width: 768px;
          margin: 0 auto;
          background: var(--gradient-page);
        }

        .chat-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: var(--space-4) var(--space-5);
          background: rgba(255, 255, 255, 0.8);
          backdrop-filter: blur(12px);
          border-bottom: 1px solid var(--border-light);
          position: sticky;
          top: 0;
          z-index: 10;
        }

        .back-button {
          width: 40px;
          height: 40px;
          border-radius: var(--radius-xl);
          border: 1px solid var(--border-light);
          background: var(--white);
          color: var(--text-secondary);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-fast);
        }

        .back-button:hover {
          background: var(--gray-50);
          border-color: var(--border-medium);
        }

        .header-center {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--space-1);
        }

        .session-badge {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          padding: var(--space-1) var(--space-3);
          background: var(--teal-50);
          border-radius: var(--radius-full);
          font-size: 10px;
          font-weight: var(--weight-semibold);
          color: var(--teal-700);
          text-transform: uppercase;
          letter-spacing: var(--tracking-wider);
        }

        .session-badge::before {
          content: '';
          width: 6px;
          height: 6px;
          background: var(--teal-500);
          border-radius: var(--radius-full);
          animation: pulse 2s infinite;
        }

        .survey-title {
          font-size: var(--text-base);
          font-weight: var(--weight-semibold);
          color: var(--text-primary);
        }

        .progress-section {
          padding: var(--space-3) var(--space-5);
          background: rgba(255, 255, 255, 0.6);
          border-bottom: 1px solid var(--border-light);
        }

        .progress-labels {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: var(--space-2);
          font-size: var(--text-xs);
          font-weight: var(--weight-medium);
          color: var(--text-secondary);
        }

        .question-count {
          color: var(--primary);
        }

        .session-progress-bar {
          height: 6px;
          background: var(--gray-200);
          border-radius: var(--radius-full);
          overflow: hidden;
        }

        .session-progress-fill {
          height: 100%;
          background: var(--gradient-primary);
          border-radius: var(--radius-full);
          transition: width var(--transition-slow);
        }

        .interactive-container {
          margin-top: -var(--space-2);
          margin-bottom: var(--space-2);
        }

        .skip-btn {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          margin: 0 auto var(--space-3);
          padding: var(--space-2) var(--space-4);
          background: var(--white);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-full);
          font-size: var(--text-xs);
          font-weight: var(--weight-medium);
          color: var(--text-secondary);
          cursor: pointer;
          transition: all var(--transition-fast);
          box-shadow: var(--shadow-sm);
        }

        .skip-btn:hover {
          background: var(--gray-50);
          border-color: var(--border-medium);
          color: var(--text-primary);
          transform: translateY(-1px);
          box-shadow: var(--shadow-md);
        }

        .animate-in {
          animation: slideUp 0.3s ease-out;
        }

        @keyframes slideUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: var(--space-5);
          display: flex;
          flex-direction: column;
          gap: var(--space-5);
        }

        .message {
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
        }

        .message-user {
          align-items: flex-end;
        }

        .message-meta {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          padding-left: var(--space-1);
        }

        .sender-label {
          font-size: var(--text-xs);
          font-weight: var(--weight-medium);
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: var(--tracking-wide);
        }

        .loading-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          flex: 1;
          gap: var(--space-4);
        }

        .loading-state p {
          color: var(--text-secondary);
          font-size: var(--text-sm);
        }

        .input-container {
          padding: var(--space-4) var(--space-5);
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(12px);
          border-top: 1px solid var(--border-light);
        }

        .input-wrapper {
          display: flex;
          align-items: center;
          gap: var(--space-2);
          background: var(--white);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-3xl);
          padding: var(--space-2) var(--space-3);
          transition: all var(--transition-fast);
        }

        .input-wrapper:focus-within {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px var(--input-focus-ring);
        }

        .input-icon {
          color: var(--text-muted);
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }

        .message-input {
          flex: 1;
          border: none;
          outline: none;
          background: transparent;
          font-size: var(--text-base);
          font-family: var(--font-primary);
          color: var(--text-primary);
          resize: none;
          min-height: 24px;
          max-height: 120px;
          padding: var(--space-2) 0;
        }

        .message-input::placeholder {
          color: var(--text-muted);
        }

        .mic-button {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-full);
          border: none;
          background: transparent;
          color: var(--text-muted);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-fast);
          flex-shrink: 0;
        }

        .mic-button:hover {
          background: var(--gray-100);
          color: var(--text-secondary);
        }

        .send-button {
          width: 40px;
          height: 40px;
          border-radius: var(--radius-full);
          border: none;
          background: var(--gradient-primary);
          color: var(--white);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-fast);
          flex-shrink: 0;
          box-shadow: var(--shadow-teal);
        }

        .send-button:hover:not(:disabled) {
          transform: scale(1.05);
          box-shadow: var(--shadow-teal-lg);
        }

        .send-button:disabled {
          opacity: 0.4;
          cursor: not-allowed;
          transform: none;
        }

        .completion-banner {
          padding: var(--space-8) var(--space-5);
          background: linear-gradient(135deg, var(--green-50) 0%, var(--teal-50) 100%);
          text-align: center;
          border-top: 1px solid var(--green-100);
        }

        .completion-icon {
          width: 48px;
          height: 48px;
          background: var(--green-500);
          color: var(--white);
          border-radius: var(--radius-full);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: var(--text-xl);
          margin-bottom: var(--space-3);
          box-shadow: var(--shadow-md);
        }

        .completion-banner p {
          font-size: var(--text-lg);
          font-weight: var(--weight-semibold);
          color: var(--text-primary);
          margin-bottom: var(--space-1);
        }

        .completion-banner span {
          font-size: var(--text-sm);
          color: var(--text-secondary);
        }

        /* Mobile responsiveness */
        @media (max-width: 640px) {
          .chat-header {
            padding: var(--space-3) var(--space-4);
          }

          .survey-title {
            font-size: var(--text-sm);
          }

          .messages-container {
            padding: var(--space-4);
          }

          .input-container {
            padding: var(--space-3) var(--space-4);
          }

          .send-button {
            width: 36px;
            height: 36px;
          }

          .mic-button {
            width: 32px;
            height: 32px;
          }
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }
      `}</style>
    </div>
  )
}
