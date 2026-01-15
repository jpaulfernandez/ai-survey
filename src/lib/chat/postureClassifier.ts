/**
 * AI Posture Classifier
 * 
 * Classifies respondent's answer posture to determine appropriate response strategy.
 * Uses a more nuanced approach than simple "sufficient/shallow" classification.
 * 
 * Postures:
 * - sufficient: Answer adequately addresses the question
 * - shallow_but_open: Brief answer but respondent seems willing to elaborate
 * - unclear_but_open: Confusing/vague answer but not resistant
 * - not_applicable: Respondent indicates situation doesn't apply to them
 * - resistant: Shows disengagement, confusion, or mild pushback
 * - explicit_boundary: Clearly states they don't want/can't share more
 */

import { GoogleGenerativeAI } from '@google/generative-ai'

export type AnswerPosture = 
  | 'sufficient'
  | 'shallow_but_open'
  | 'unclear_but_open'
  | 'not_applicable'
  | 'resistant'
  | 'explicit_boundary'

export type ResponseStrategy =
  | 'acknowledge_and_advance'
  | 'gentle_probe'
  | 'clarifying_probe'
  | 'acknowledge_and_skip'
  | 'normalize_and_offer_skip'
  | 'respect_and_move_on'

// Map postures to strategies
const POSTURE_TO_STRATEGY: Record<AnswerPosture, ResponseStrategy> = {
  sufficient: 'acknowledge_and_advance',
  shallow_but_open: 'gentle_probe',
  unclear_but_open: 'clarifying_probe',
  not_applicable: 'acknowledge_and_skip',
  resistant: 'normalize_and_offer_skip',
  explicit_boundary: 'respect_and_move_on',
}

// Map strategies to whether they advance to next question
export const STRATEGY_ADVANCES: Record<ResponseStrategy, boolean> = {
  acknowledge_and_advance: true,
  gentle_probe: false,
  clarifying_probe: false,
  acknowledge_and_skip: true,
  normalize_and_offer_skip: true, // Skip after normalizing
  respect_and_move_on: true,
}

export interface PostureClassificationInput {
  question: string
  answer: string
  probeCount: number
  questionCategory?: 'profiling' | 'open_ended' | 'scale'
}

export interface PostureClassificationResult {
  posture: AnswerPosture
  strategy: ResponseStrategy
  shouldAdvance: boolean
}

// Classification prompt - minimal tokens
const CLASSIFICATION_PROMPT = `Classify the respondent's answer posture. Output ONLY one word.

Postures:
- sufficient: Answer adequately addresses the question
- shallow_but_open: Brief but willing to elaborate
- unclear_but_open: Vague but not resistant
- not_applicable: Situation doesn't apply (e.g., "none", "not really")
- resistant: Disengaged, confused, pushback (e.g., "what", "idk")
- explicit_boundary: Won't/can't share more (e.g., "nothing to tell", "that's all")

Question: "{question}"
Answer: "{answer}"

Posture:`

/**
 * Classify answer posture using AI
 */
export async function classifyPosture(
  input: PostureClassificationInput,
  apiKey: string
): Promise<PostureClassificationResult | null> {
  // Rule-based checks first (fast path)
  const ruleBasedResult = classifyPostureByRules(input)
  if (ruleBasedResult) {
    return ruleBasedResult
  }

  // Use AI for ambiguous cases
  if (!apiKey) {
    // Fallback to shallow_but_open if no API key
    return {
      posture: 'shallow_but_open',
      strategy: 'gentle_probe',
      shouldAdvance: false,
    }
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

    const prompt = CLASSIFICATION_PROMPT
      .replace('{question}', input.question)
      .replace('{answer}', input.answer)

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 10,
        temperature: 0.1,
      },
    })

    const responseText = result.response.text().trim().toLowerCase()
    
    const validPostures: AnswerPosture[] = [
      'sufficient', 'shallow_but_open', 'unclear_but_open',
      'not_applicable', 'resistant', 'explicit_boundary'
    ]
    
    const posture = validPostures.find(p => responseText.includes(p.replace('_', ''))) 
      || validPostures.find(p => responseText.includes(p))
      || 'shallow_but_open' // Default fallback

    const strategy = POSTURE_TO_STRATEGY[posture]
    
    return {
      posture,
      strategy,
      shouldAdvance: STRATEGY_ADVANCES[strategy],
    }
  } catch (error) {
    console.error('Posture classification error:', error)
    return null
  }
}

/**
 * Rule-based posture classification for clear-cut cases
 */
function classifyPostureByRules(input: PostureClassificationInput): PostureClassificationResult | null {
  const answer = input.answer.trim().toLowerCase()
  const wordCount = answer.split(/\s+/).filter(Boolean).length

  // PROFILING questions: Auto-accept any non-empty answer (1+ words)
  // These are demographic/factual questions that don't need probing
  if (input.questionCategory === 'profiling' && wordCount >= 1) {
    return {
      posture: 'sufficient',
      strategy: 'acknowledge_and_advance',
      shouldAdvance: true,
    }
  }

  // Explicit boundary patterns
  const boundaryPatterns = [
    /nothing (more |else )?(to )?(share|add|say|expand|tell)/i,
    /that'?s (all|it|everything)/i,
    /i (don'?t|do not) want to/i,
    /prefer not to/i,
    /can'?t (share|say|tell)/i,
    /^no\.?$/i,
    /^nope\.?$/i,
  ]
  if (boundaryPatterns.some(p => p.test(answer))) {
    return {
      posture: 'explicit_boundary',
      strategy: 'respect_and_move_on',
      shouldAdvance: true,
    }
  }

  // Not applicable patterns
  const notApplicablePatterns = [
    /^(n\/?a|na|none|nothing)\.?$/i,
    /doesn'?t apply/i,
    /not applicable/i,
    /haven'?t (experienced|had|done)/i,
    /don'?t (have|do) (that|this|any)/i,
    /we don'?t have/i,
    /not really/i,
  ]
  if (notApplicablePatterns.some(p => p.test(answer))) {
    return {
      posture: 'not_applicable',
      strategy: 'acknowledge_and_skip',
      shouldAdvance: true,
    }
  }

  // Resistant patterns
  const resistantPatterns = [
    /^(what|huh|idk|dunno)\??$/i,
    /^(i don'?t know|no idea)\.?$/i,
    /^[?]+$/,
  ]
  if (resistantPatterns.some(p => p.test(answer))) {
    return {
      posture: 'resistant',
      strategy: 'normalize_and_offer_skip',
      shouldAdvance: true,
    }
  }

  // Sufficient if long enough (20+ words for open-ended)
  if (wordCount >= 20) {
    return {
      posture: 'sufficient',
      strategy: 'acknowledge_and_advance',
      shouldAdvance: true,
    }
  }

  // Let AI classify ambiguous cases
  return null
}

/**
 * Get strategy for a posture
 */
export function getStrategy(posture: AnswerPosture): ResponseStrategy {
  return POSTURE_TO_STRATEGY[posture]
}
