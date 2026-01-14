'use client'

import React, { useState, useRef, useEffect } from 'react'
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
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(session.currentQuestionIndex || 0)
  const [isCompleted, setIsCompleted] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  
  const questions = survey.questions as Question[] || []
  const currentQuestion = questions[currentQuestionIndex]

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Initialize with first question
  useEffect(() => {
    if (messages.length === 0 && currentQuestion) {
      // Simulate AI asking the first question
      setMessages([{
        role: 'ai',
        content: getInitialGreeting(),
        timestamp: new Date(),
      }])
      
      // After greeting, ask first question
      setTimeout(() => {
        setMessages(prev => [...prev, {
          role: 'ai',
          content: currentQuestion.text,
          timestamp: new Date(),
        }])
      }, 1000)
    }
  }, [])

  const getInitialGreeting = () => {
    return `Hello! Thank you for participating in this interview about "${survey.title}". I'll be asking you some questions, and feel free to share as much detail as you're comfortable with. Let's begin!`
  }

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading || !currentQuestion) return

    const userMessage = inputValue.trim()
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
        }),
      })

      if (!response.ok) throw new Error('Chat failed')

      const data = await response.json()

      // Add AI response
      setMessages(prev => [...prev, {
        role: 'ai',
        content: data.response,
        timestamp: new Date(),
      }])

      // Check if we should move to next question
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
        content: "I apologize, but I encountered an issue. Let me try again. Could you please repeat your response?",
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
      `}</style>
    </div>
  )
}
