'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import type { Survey, Session, Question } from '@/payload-types'

interface Message {
  role: 'ai' | 'user'
  content: string
  timestamp: Date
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
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(session.currentQuestionIndex || 0)
  const [isCompleted, setIsCompleted] = useState(false)
  const [questions, setQuestions] = useState<Question[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const hasInitialized = useRef(false)
  
  const currentQuestion = questions[currentQuestionIndex]

  // Load existing chat history on mount (for session resume)
  const loadChatHistory = useCallback(async () => {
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
          setCurrentQuestionIndex(data.currentQuestionIndex || 0)
          return true // History loaded
        }
      }
    } catch (error) {
      console.error('Failed to load chat history:', error)
    }
    return false // No history
  }, [sessionId])

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Fetch questions on mount
  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        // Check if questions are already populated (objects vs IDs)
        const surveyQuestions = survey.questions as any[] || []
        const hasPopulatedQuestions = surveyQuestions.length > 0 && 
          typeof surveyQuestions[0] === 'object' && 
          surveyQuestions[0].text

        if (hasPopulatedQuestions) {
          // Sort by order field
          const sorted = [...surveyQuestions].sort((a, b) => (a.order || 0) - (b.order || 0))
          setQuestions(sorted as Question[])
        } else {
          // Fetch questions for this survey
          const response = await fetch(`/api/questions?survey=${survey.id}`)
          if (response.ok) {
            const data = await response.json()
            const sorted = (data.docs || []).sort((a: Question, b: Question) => 
              (a.order || 0) - (b.order || 0)
            )
            setQuestions(sorted)
          }
        }
      } catch (error) {
        console.error('Failed to fetch questions:', error)
      }
    }
    fetchQuestions()
  }, [survey.id, survey.questions])

  // Initialize chat - either resume or start fresh
  useEffect(() => {
    if (hasInitialized.current || questions.length === 0) return
    hasInitialized.current = true

    const initializeChat = async () => {
      setIsLoadingHistory(true)
      const hasHistory = await loadChatHistory()
      setIsLoadingHistory(false)
      
      const firstQuestion = questions[currentQuestionIndex]
      if (!hasHistory && firstQuestion) {
        // Fresh start - show greeting with first question included
        setMessages([
          {
            role: 'ai',
            content: `Hello! Thank you for participating in this interview about "${survey.title}". I'll be asking you some questions, and feel free to share as much detail as you're comfortable with.\n\nLet's begin with our first question:\n\n**${firstQuestion.text}**`,
            timestamp: new Date(),
          }
        ])
      }
    }
    
    initializeChat()
  }, [loadChatHistory, questions, currentQuestionIndex, survey.title])

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || !currentQuestion) return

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
      // Send to AI chat endpoint
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          surveyId: survey.id,
          questionId: currentQuestion.id,
          message: userMessage,
          currentQuestionIndex,
          researchObjective: survey.researchObjective,
          questionCategory: currentQuestion.category,
          questionText: currentQuestion.text,
          conversationHistory: messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Chat failed')
      }

      // Add AI response
      setMessages(prev => [...prev, {
        role: 'ai',
        content: data.response,
        timestamp: new Date(),
      }])

      // Handle next question
      if (data.moveToNext) {
        if (currentQuestionIndex + 1 < questions.length) {
          const nextIndex = currentQuestionIndex + 1
          setCurrentQuestionIndex(nextIndex)
          const nextQuestion = questions[nextIndex]
          
          // Ask next question after a delay
          setTimeout(() => {
            setMessages(prev => [...prev, {
              role: 'ai',
              content: nextQuestion.text,
              timestamp: new Date(),
            }])
          }, 1500)
        } else {
          // Survey complete - update session status
          await fetch(`/api/sessions/${sessionId}/complete`, { method: 'POST' })
          setIsCompleted(true)
          setTimeout(() => {
            setMessages(prev => [...prev, {
              role: 'ai',
              content: "Thank you so much for taking the time to share your thoughts with me today! Your responses have been really valuable. The interview is now complete.",
              timestamp: new Date(),
            }])
          }, 1000)
        }
      }
    } catch (error) {
      console.error('Chat error:', error)
      setMessages(prev => [...prev, {
        role: 'ai',
        content: error instanceof Error ? error.message : "I apologize, but I encountered an issue. Please try again.",
        timestamp: new Date(),
      }])
    } finally {
      setIsLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleSkip = async () => {
    if (!currentQuestion || currentQuestion.required || isLoading) return

    setIsLoading(true)

    try {
      // Record skip
      await fetch('/api/chat/skip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          questionId: currentQuestion.id,
        }),
      })

      if (currentQuestionIndex + 1 < questions.length) {
        const nextIndex = currentQuestionIndex + 1
        setCurrentQuestionIndex(nextIndex)
        const nextQuestion = questions[nextIndex]
        
        setMessages(prev => [...prev, {
          role: 'ai',
          content: `No problem! Let's move on. ${nextQuestion.text}`,
          timestamp: new Date(),
        }])
      } else {
        setIsCompleted(true)
        setMessages(prev => [...prev, {
          role: 'ai',
          content: "Thank you for completing the interview! Your responses have been recorded.",
          timestamp: new Date(),
        }])
      }
    } catch (error) {
      console.error('Skip error:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div className="chat-container">
      {/* Header */}
      <header className="chat-header">
        <div className="header-content">
          <h1>{survey.title}</h1>
          <span className="question-progress">
            Question {currentQuestionIndex + 1} of {questions.length}
          </span>
        </div>
      </header>

      {/* Messages */}
      <div className="messages-container">
        {isLoadingHistory ? (
          <div className="loading-history">
            <div className="typing-indicator">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
            </div>
            <p>Loading your conversation...</p>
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
      {!isCompleted && (
        <div className="input-container">
          <div className="input-wrapper">
            <textarea
              ref={inputRef}
              className="input-glass message-input"
              placeholder="Type your response..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              rows={1}
            />
            <button 
              className="btn-primary send-button"
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || isLoading}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 2L11 13" />
                <path d="M22 2L15 22L11 13L2 9L22 2Z" />
              </svg>
            </button>
          </div>
          
          {currentQuestion && !currentQuestion.required && (
            <button 
              className="skip-button"
              onClick={handleSkip}
              disabled={isLoading}
            >
              Skip this question
            </button>
          )}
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

        .skip-button {
          width: 100%;
          margin-top: var(--space-3);
          background: transparent;
          border: none;
          color: var(--text-muted);
          font-size: var(--text-sm);
          cursor: pointer;
          padding: var(--space-2);
          transition: color var(--transition-fast);
        }

        .skip-button:hover {
          color: var(--text-primary);
        }

        .skip-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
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
