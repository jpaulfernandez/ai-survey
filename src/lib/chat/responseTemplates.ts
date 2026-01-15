/**
 * Response Templates - Posture-Aware
 * 
 * Templates for each response strategy, following the tone guidelines:
 * - Warm, calm, respectful
 * - Human, not corporate
 * - Normalize absence and silence
 * - No repeated stock phrases
 */

import type { ResponseStrategy } from './postureClassifier'
import type { QuestionContext } from './answerEvaluator'

// Response templates organized by strategy
// Natural transition phrases to add variety
const TRANSITION_PHRASES = [
  '', // Often no transition, just move on
  'Building on that... ',
  'Shifting gears... ',
  'Moving along... ',
  'One more thing... ',
]

function getRandomTransition(): string {
  return TRANSITION_PHRASES[Math.floor(Math.random() * TRANSITION_PHRASES.length)]
}

const RESPONSE_TEMPLATES: Record<ResponseStrategy, string[]> = {
  acknowledge_and_advance: [
    'Got it.',
    'Understood.',
    'Makes sense.',
    'Okay.',
    'Right.',
  ],
  gentle_probe: [
    "If you're open to it, could you tell me a bit more about that?",
    "Would you like to share any more details about that?",
    "Is there anything else you'd like to add?",
    "Feel free to expand on that if you'd like — or we can move on.",
  ],
  clarifying_probe: [
    "Just to make sure I understand — could you clarify what you meant?",
    "I want to make sure I'm following — could you explain a bit more?",
    "Could you help me understand that better?",
  ],
  acknowledge_and_skip: [
    "Got it — sounds like this doesn't apply to you. Let's move on.",
    "That's completely understandable. We'll move on.",
    "No problem — not everyone has an experience here.",
    "That's okay. Let's continue to the next question.",
  ],
  normalize_and_offer_skip: [
    "That's okay — if this question isn't clear or relevant, we can skip it.",
    "No worries at all. We can move on if you'd prefer.",
    "It's fine if you're not sure — let's continue.",
  ],
  respect_and_move_on: [
    "Understood. Thank you for letting me know — we'll move on.",
    "Of course. Let's continue with the next question.",
    "No problem at all. Moving on.",
    "That's perfectly fine. Let's proceed.",
  ],
}

// Track used responses per session to avoid repetition
export type ResponseHistory = Record<string, string[]>

/**
 * Get a response for a strategy, avoiding recently used ones
 */
export function getResponse(
  strategy: ResponseStrategy,
  history: ResponseHistory = {}
): { response: string; updatedHistory: ResponseHistory } {
  const templates = RESPONSE_TEMPLATES[strategy]
  const usedResponses = history[strategy] || []

  // Find first unused response
  let selectedResponse = templates.find(r => !usedResponses.includes(r))
  
  // If all used, cycle back
  if (!selectedResponse) {
    selectedResponse = templates[0]
    // Reset history for this strategy
    history[strategy] = []
  }

  const updatedHistory: ResponseHistory = {
    ...history,
    [strategy]: [...(history[strategy] || []), selectedResponse],
  }

  return {
    response: selectedResponse,
    updatedHistory,
  }
}

/**
 * Build a complete message with transition to next question
 */
export function buildResponseMessage(
  strategy: ResponseStrategy,
  nextQuestion: QuestionContext | null,
  history: ResponseHistory = {}
): { message: string; updatedHistory: ResponseHistory } {
  const { response, updatedHistory } = getResponse(strategy, history)

  if (!nextQuestion) {
    // Survey complete
    return {
      message: "All done! Your responses have been recorded. 🎉",
      updatedHistory,
    }
  }

  // Build question text with options if applicable
  let questionText = nextQuestion.text
  if (nextQuestion.options && nextQuestion.options.length > 0) {
    if (nextQuestion.type === 'multiple_choice' || nextQuestion.type === 'likert') {
      const optionsList = nextQuestion.options.map(o => o.label).join(', ')
      questionText += ` (Options: ${optionsList})`
    }
  }

  // Add random transition for variety
  const transition = getRandomTransition()

  // Combine response with transition and next question
  const message = `${response}${transition ? '\n\n' + transition : '\n\n'}${questionText}`

  return {
    message,
    updatedHistory,
  }
}

/**
 * Build a probe message (no next question, just the probe)
 */
export function buildProbeMessage(
  strategy: ResponseStrategy,
  history: ResponseHistory = {}
): { message: string; updatedHistory: ResponseHistory } {
  const { response, updatedHistory } = getResponse(strategy, history)
  return {
    message: response,
    updatedHistory,
  }
}
