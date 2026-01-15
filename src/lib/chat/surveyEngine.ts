/**
 * Survey Engine - Core Controller/State Machine
 * 
 * Orchestrates the survey flow following PDR architecture:
 * 1. Receive answer
 * 2. Run deterministic checks
 * 3. Decide: Accept / Probe / Advance
 */

import { evaluateAnswer, type QuestionContext, type EvaluationResult } from './answerEvaluator'
import { selectProbe, getFallbackProbe, type ProbeHistory } from './probeTemplates'
import { classifyAnswer, getProbeFromClassification, isSufficient } from './aiClassifier'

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
  probeHistory: ProbeHistory
  probeCount: number  // Probes for current question
  aiCallCount: number
  isComplete: boolean
}

export interface ProcessResult {
  message: string
  nextQuestionId: string | null
  isComplete: boolean
  updatedState: SurveyState
  aiWasCalled: boolean
}

export interface SurveyEngineConfig {
  apiKey: string
  maxProbesPerQuestion: number
}

/**
 * Check if a question's dependencies are met
 */
function isDependencyMet(
  question: QuestionContext & { dependsOnQuestion?: string; dependsOnAnswer?: string },
  answeredQuestions: AnsweredQuestion[]
): boolean {
  if (!question.dependsOnQuestion) return true

  const parentAnswer = answeredQuestions.find(
    a => a.questionId === question.dependsOnQuestion
  )

  if (!parentAnswer || parentAnswer.skipped) return false

  // Match by answer text (case-insensitive)
  return parentAnswer.answer.toLowerCase().includes(
    (question.dependsOnAnswer || '').toLowerCase()
  )
}

/**
 * Get the next applicable question
 */
export function getNextQuestion(
  questions: (QuestionContext & { dependsOnQuestion?: string; dependsOnAnswer?: string })[],
  answeredQuestions: AnsweredQuestion[],
  currentQuestionId: string | null
): QuestionContext | null {
  const answeredIds = new Set(answeredQuestions.map(a => a.questionId))
  
  // Find current index
  const currentIndex = currentQuestionId 
    ? questions.findIndex(q => q.questionId === currentQuestionId)
    : -1

  // Look for next unanswered question
  for (let i = currentIndex + 1; i < questions.length; i++) {
    const question = questions[i]
    
    if (answeredIds.has(question.questionId)) continue
    
    if (isDependencyMet(question, answeredQuestions)) {
      return question
    } else {
      // Skip this question due to dependency
      answeredQuestions.push({
        questionId: question.questionId,
        questionText: question.text,
        answer: '',
        skipped: true,
        skippedReason: 'dependency',
      })
    }
  }

  return null // Survey complete
}

/**
 * Process a user answer through the evaluation pipeline
 */
export async function processAnswer(
  answer: string,
  currentQuestion: QuestionContext,
  state: SurveyState,
  questions: QuestionContext[],
  config: SurveyEngineConfig
): Promise<ProcessResult> {
  let aiWasCalled = false
  let { probeHistory, probeCount, aiCallCount, answeredQuestions } = state

  // Step 1: Rule-based evaluation
  const evaluation: EvaluationResult = evaluateAnswer({
    answer,
    question: currentQuestion,
    probeCount,
    maxProbes: config.maxProbesPerQuestion,
  })

  // Step 2: Handle based on evaluation result
  if (evaluation.status === 'accept') {
    // Accept answer and move to next question
    const updatedAnswers = updateAnswer(answeredQuestions, currentQuestion, answer)
    const nextQuestion = getNextQuestion(questions as any, updatedAnswers, currentQuestion.questionId)

    if (!nextQuestion) {
      return {
        message: "Thank you so much for sharing your thoughts with me today! 🙏 Your responses have been recorded and will really help with the research.",
        nextQuestionId: null,
        isComplete: true,
        updatedState: {
          ...state,
          currentQuestionId: null,
          answeredQuestions: updatedAnswers,
          probeCount: 0,
          isComplete: true,
        },
        aiWasCalled,
      }
    }

    return {
      message: buildTransitionMessage(nextQuestion),
      nextQuestionId: nextQuestion.questionId,
      isComplete: false,
      updatedState: {
        ...state,
        currentQuestionId: nextQuestion.questionId,
        answeredQuestions: updatedAnswers,
        probeCount: 0,
      },
      aiWasCalled,
    }
  }

  if (evaluation.status === 'needs_probe') {
    // Use template-based probe
    const { probe, updatedHistory } = evaluation.probeCategory
      ? selectProbe(evaluation.probeCategory, currentQuestion.questionId, probeHistory)
      : getFallbackProbe(currentQuestion.questionId, probeHistory)

    return {
      message: probe,
      nextQuestionId: currentQuestion.questionId,
      isComplete: false,
      updatedState: {
        ...state,
        probeHistory: updatedHistory,
        probeCount: probeCount + 1,
      },
      aiWasCalled,
    }
  }

  // Step 3: AI Classification (only when inconclusive)
  if (evaluation.status === 'needs_ai_classification') {
    aiWasCalled = true
    aiCallCount++

    const classificationResult = await classifyAnswer(
      {
        question: currentQuestion.text,
        questionCategory: currentQuestion.category,
        answer,
      },
      config.apiKey
    )

    if (classificationResult && isSufficient(classificationResult.classification)) {
      // AI says it's sufficient - accept and move on
      const updatedAnswers = updateAnswer(answeredQuestions, currentQuestion, answer)
      const nextQuestion = getNextQuestion(questions as any, updatedAnswers, currentQuestion.questionId)

      if (!nextQuestion) {
        return {
          message: "Thank you so much for sharing your thoughts with me today! 🙏 Your responses have been recorded and will really help with the research.",
          nextQuestionId: null,
          isComplete: true,
          updatedState: {
            ...state,
            currentQuestionId: null,
            answeredQuestions: updatedAnswers,
            probeCount: 0,
            aiCallCount,
            isComplete: true,
          },
          aiWasCalled,
        }
      }

      return {
        message: buildTransitionMessage(nextQuestion),
        nextQuestionId: nextQuestion.questionId,
        isComplete: false,
        updatedState: {
          ...state,
          currentQuestionId: nextQuestion.questionId,
          answeredQuestions: updatedAnswers,
          probeCount: 0,
          aiCallCount,
        },
        aiWasCalled,
      }
    }

    // AI says it needs probing, or classification failed - use appropriate probe
    const probeCategory = classificationResult
      ? getProbeFromClassification(classificationResult.classification)
      : null

    const { probe, updatedHistory } = probeCategory
      ? selectProbe(probeCategory, currentQuestion.questionId, probeHistory)
      : getFallbackProbe(currentQuestion.questionId, probeHistory)

    return {
      message: probe,
      nextQuestionId: currentQuestion.questionId,
      isComplete: false,
      updatedState: {
        ...state,
        probeHistory: updatedHistory,
        probeCount: probeCount + 1,
        aiCallCount,
      },
      aiWasCalled,
    }
  }

  // Fallback (shouldn't reach here)
  return {
    message: "Could you tell me more about that?",
    nextQuestionId: currentQuestion.questionId,
    isComplete: false,
    updatedState: state,
    aiWasCalled,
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
 * Build a natural question message
 */
function buildQuestionMessage(question: QuestionContext): string {
  let message = question.text

  // Add options for choice questions
  if (question.options && question.options.length > 0) {
    if (question.type === 'multiple_choice' || question.type === 'likert') {
      const optionsList = question.options.map(o => o.label).join(', ')
      message += ` (Options: ${optionsList})`
    }
  }

  return message
}

// Warm transition phrases to use when moving to next question
const TRANSITION_PHRASES = [
  "Thanks for sharing that! ",
  "Great, I appreciate your response! ",
  "Got it, thanks! ",
  "That's really helpful, thank you! ",
  "Wonderful, I appreciate you sharing! ",
  "Thank you for that! ",
]

/**
 * Build a transition message with warm acknowledgment before the next question
 */
function buildTransitionMessage(question: QuestionContext): string {
  // Pick a random transition phrase
  const phrase = TRANSITION_PHRASES[Math.floor(Math.random() * TRANSITION_PHRASES.length)]
  return phrase + buildQuestionMessage(question)
}

/**
 * Initialize survey state for a new session
 */
export function initializeSurveyState(firstQuestionId: string | null): SurveyState {
  return {
    currentQuestionId: firstQuestionId,
    answeredQuestions: [],
    probeHistory: {},
    probeCount: 0,
    aiCallCount: 0,
    isComplete: false,
  }
}
