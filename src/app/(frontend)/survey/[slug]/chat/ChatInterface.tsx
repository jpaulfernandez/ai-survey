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
        // Fresh start - show greeting and first question
        setMessages([{
          role: 'ai',
          content: getInitialGreeting(),
          timestamp: new Date(),
        }])
        
        setTimeout(() => {
          setMessages(prev => [...prev, {
            role: 'ai',
            content: firstQuestion.text,
            timestamp: new Date(),
          }])
        }, 1000)
      }
    }
    
    initializeChat()
  }, [loadChatHistory, questions, currentQuestionIndex])

  const getInitialGreeting = () => {
    return `Hello! Thank you for participating in this interview about "${survey.title}". I'll be asking you some questions, and feel free to share as much detail as you're comfortable with. Let's begin!`
  }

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
    const newMessages = [...messages, {
      role: 'user' as const,
      content: userMessage,
      timestamp: new Date(),
    }]
    setMessages(newMessages)

    try {
      // Send to AI chat endpoint with streaming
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

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Chat failed')
      }

      // Handle SSE streaming
      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader available')

      const decoder = new TextDecoder()
      let streamedResponse = ''
      let moveToNext = false

      // Add placeholder for streaming AI response
      setMessages(prev => [...prev, {
        role: 'ai',
        content: '',
        timestamp: new Date(),
      }])

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))
              
              if (data.chunk) {
                streamedResponse += data.chunk
                // Update the last AI message with streamed content
                setMessages(prev => {
                  const updated = [...prev]
                  if (updated.length > 0 && updated[updated.length - 1].role === 'ai') {
                    updated[updated.length - 1] = {
                      ...updated[updated.length - 1],
                      content: streamedResponse,
                    }
                  }
                  return updated
                })
              }

              if (data.done) {
                moveToNext = data.moveToNext
              }
            } catch (e) {
              // Skip invalid JSON
            }
          }
        }
      }

      // Handle next question
      if (moveToNext) {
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
          // Survey complete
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
        content: error instanceof Error && error.message ? error.message : "I apologize, but I encountered an issue. Let me try again. Could you please repeat your response?",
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
        }

        .chat-header {
          padding: 1rem 1.5rem;
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          background: var(--charcoal-surface);
        }

        .header-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .chat-header h1 {
          font-size: var(--text-lg);
          font-weight: var(--weight-semibold);
        }

        .question-progress {
          font-size: var(--text-sm);
          color: var(--text-secondary);
          background: var(--glass-surface);
          padding: 0.25rem 0.75rem;
          border-radius: var(--radius-full);
        }

        .messages-container {
          flex: 1;
          overflow-y: auto;
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .message {
          display: flex;
          gap: 0.75rem;
          align-items: flex-start;
        }

        .message-user {
          justify-content: flex-end;
        }

        .avatar {
          width: 32px;
          height: 32px;
          background: var(--glass-surface);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--electric-amber);
          flex-shrink: 0;
        }

        .input-container {
          padding: 1rem 1.5rem;
          border-top: 1px solid rgba(255, 255, 255, 0.1);
          background: var(--charcoal-surface);
        }

        .input-wrapper {
          display: flex;
          gap: 0.75rem;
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
        }

        .skip-button {
          width: 100%;
          margin-top: 0.75rem;
          background: transparent;
          border: none;
          color: var(--text-secondary);
          font-size: var(--text-sm);
          cursor: pointer;
          padding: 0.5rem;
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
          gap: 1rem;
        }

        .loading-history p {
          color: var(--text-secondary);
          font-size: var(--text-sm);
        }

        /* Mobile responsiveness */
        @media (max-width: 640px) {
          .chat-header {
            padding: 0.75rem 1rem;
          }

          .header-content {
            flex-direction: column;
            gap: 0.5rem;
            align-items: flex-start;
          }

          .chat-header h1 {
            font-size: var(--text-base);
          }

          .messages-container {
            padding: 1rem;
          }

          .input-container {
            padding: 0.75rem 1rem;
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
