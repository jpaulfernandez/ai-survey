/**
 * Survey Engine - Posture-Aware State Machine
 * 
 * Orchestrates the survey flow with posture-aware probing:
 * 1. Receive answer
 * 2. Classify posture (rule-based first, then AI)
 * 3. Select response strategy
 * 4. Generate response and decide next action
 */

import { classifyPosture, STRATEGY_ADVANCES, type PostureClassificationResult } from './postureClassifier'
import { buildResponseMessage, buildProbeMessage, type ResponseHistory } from './responseTemplates'

export interface QuestionContext {
  questionId: string
  text: string
  type: 'short_text' | 'long_text' | 'multiple_choice' | 'multi_select' | 'likert'
  category: 'profiling' | 'open_ended' | 'scale'
  options?: { label: string; value: string }[]
  required?: boolean
  dependsOnQuestion?: string
  dependsOnAnswer?: string
}

export interface AnsweredQuestion {
  questionId: string
  questionText: string
  answer: string
  skipped: boolean
  skippedReason?: 'dependency' | 'user'
}

export interface SurveyState {
  currentQuestionId: string | null
  answeredQuestions: AnsweredQuestion[]
  responseHistory: ResponseHistory
  probeCount: number
  aiCallCount: number
  isComplete: boolean
}

export interface ProcessResult {
  message: string
  nextQuestionId: string | null
  isComplete: boolean
  updatedState: SurveyState
  aiWasCalled: boolean
  posture?: string
  strategy?: string
}

export interface SurveyEngineConfig {
  apiKey: string
  maxProbesPerQuestion: number
}

/**
 * Check if a question's dependencies are met
 */
function isDependencyMet(
  question: QuestionContext,
  answeredQuestions: AnsweredQuestion[]
): boolean {
  if (!question.dependsOnQuestion) return true

  const parentAnswer = answeredQuestions.find(
    a => a.questionId === question.dependsOnQuestion
  )

  if (!parentAnswer || parentAnswer.skipped) return false

  // Match by answer text (case-insensitive, partial match)
  const answerLower = parentAnswer.answer.toLowerCase().trim()
  const expectedLower = (question.dependsOnAnswer || '').toLowerCase().trim()
  
  // Check for exact match or if answer contains expected value
  return answerLower === expectedLower || 
         answerLower.includes(expectedLower) ||
         expectedLower.includes(answerLower)
}

/**
 * Get the next applicable question, properly handling dependencies
 */
export function getNextQuestion(
  questions: QuestionContext[],
  answeredQuestions: AnsweredQuestion[],
  currentQuestionId: string | null
): { question: QuestionContext | null; skippedQuestions: AnsweredQuestion[] } {
  const answeredIds = new Set(answeredQuestions.map(a => a.questionId))
  const skippedQuestions: AnsweredQuestion[] = []
  
  // Find current index
  const currentIndex = currentQuestionId 
    ? questions.findIndex(q => q.questionId === currentQuestionId)
    : -1

  // Look for next unanswered question
  for (let i = currentIndex + 1; i < questions.length; i++) {
    const question = questions[i]
    
    if (answeredIds.has(question.questionId)) continue
    
    if (isDependencyMet(question, [...answeredQuestions, ...skippedQuestions])) {
      return { question, skippedQuestions }
    } else {
      // Skip this question due to dependency
      skippedQuestions.push({
        questionId: question.questionId,
        questionText: question.text,
        answer: '',
        skipped: true,
        skippedReason: 'dependency',
      })
    }
  }

  return { question: null, skippedQuestions } // Survey complete
}

/**
 * Process a user answer through the posture classification pipeline
 */
export async function processAnswer(
  answer: string,
  currentQuestion: QuestionContext,
  state: SurveyState,
  questions: QuestionContext[],
  config: SurveyEngineConfig
): Promise<ProcessResult> {
  let aiWasCalled = false
  let { responseHistory, probeCount, aiCallCount, answeredQuestions } = state

  // Max probes check - force advance
  if (probeCount >= config.maxProbesPerQuestion) {
    const updatedAnswers = updateAnswer(answeredQuestions, currentQuestion, answer)
    const { question: nextQuestion, skippedQuestions } = getNextQuestion(
      questions,
      updatedAnswers,
      currentQuestion.questionId
    )
    
    const allAnswers = [...updatedAnswers, ...skippedQuestions]
    const { message, updatedHistory } = buildResponseMessage(
      'acknowledge_and_advance',
      nextQuestion,
      responseHistory
    )

    return {
      message,
      nextQuestionId: nextQuestion?.questionId || null,
      isComplete: !nextQuestion,
      updatedState: {
        ...state,
        currentQuestionId: nextQuestion?.questionId || null,
        answeredQuestions: allAnswers,
        responseHistory: updatedHistory,
        probeCount: 0,
        isComplete: !nextQuestion,
      },
      aiWasCalled,
      posture: 'max_probes_reached',
      strategy: 'acknowledge_and_advance',
    }
  }

  // Classify the answer posture
  const classification: PostureClassificationResult | null = await classifyPosture(
    {
      question: currentQuestion.text,
      answer,
      probeCount,
    },
    config.apiKey
  )

  if (!classification) {
    // AI failed - default to advance
    const updatedAnswers = updateAnswer(answeredQuestions, currentQuestion, answer)
    const { question: nextQuestion, skippedQuestions } = getNextQuestion(
      questions,
      updatedAnswers,
      currentQuestion.questionId
    )
    
    const allAnswers = [...updatedAnswers, ...skippedQuestions]
    
    return {
      message: `Thank you for sharing.\n\n${nextQuestion?.text || 'Thank you for completing this interview!'}`,
      nextQuestionId: nextQuestion?.questionId || null,
      isComplete: !nextQuestion,
      updatedState: {
        ...state,
        currentQuestionId: nextQuestion?.questionId || null,
        answeredQuestions: allAnswers,
        probeCount: 0,
        isComplete: !nextQuestion,
      },
      aiWasCalled: true,
    }
  }

  // Check if AI was used (classification came from AI, not rules)
  // The postureClassifier uses rules first, then AI as fallback
  
  const { posture, strategy, shouldAdvance } = classification

  if (shouldAdvance) {
    // Accept answer and move to next question
    const updatedAnswers = updateAnswer(answeredQuestions, currentQuestion, answer)
    const { question: nextQuestion, skippedQuestions } = getNextQuestion(
      questions,
      updatedAnswers,
      currentQuestion.questionId
    )
    
    const allAnswers = [...updatedAnswers, ...skippedQuestions]
    const { message, updatedHistory } = buildResponseMessage(
      strategy,
      nextQuestion,
      responseHistory
    )

    return {
      message,
      nextQuestionId: nextQuestion?.questionId || null,
      isComplete: !nextQuestion,
      updatedState: {
        ...state,
        currentQuestionId: nextQuestion?.questionId || null,
        answeredQuestions: allAnswers,
        responseHistory: updatedHistory,
        probeCount: 0,
        isComplete: !nextQuestion,
      },
      aiWasCalled,
      posture,
      strategy,
    }
  } else {
    // Probe - stay on current question
    const { message, updatedHistory } = buildProbeMessage(strategy, responseHistory)

    return {
      message,
      nextQuestionId: currentQuestion.questionId,
      isComplete: false,
      updatedState: {
        ...state,
        responseHistory: updatedHistory,
        probeCount: probeCount + 1,
      },
      aiWasCalled,
      posture,
      strategy,
    }
  }
}

/**
 * Update or add an answer in the answered questions array
 */
function updateAnswer(
  answeredQuestions: AnsweredQuestion[],
  question: QuestionContext,
  answer: string
): AnsweredQuestion[] {
  const existing = answeredQuestions.find(a => a.questionId === question.questionId)
  
  if (existing) {
    return answeredQuestions.map(a =>
      a.questionId === question.questionId
        ? { ...a, answer, skipped: false }
        : a
    )
  }

  return [
    ...answeredQuestions,
    {
      questionId: question.questionId,
      questionText: question.text,
      answer,
      skipped: false,
    },
  ]
}

/**
 * Initialize survey state for a new session
 */
export function initializeSurveyState(firstQuestionId: string | null): SurveyState {
  return {
    currentQuestionId: firstQuestionId,
    answeredQuestions: [],
    responseHistory: {},
    probeCount: 0,
    aiCallCount: 0,
    isComplete: false,
  }
}
