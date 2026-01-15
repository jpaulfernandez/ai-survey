/**
 * Rule-Based Answer Evaluator
 * 
 * Evaluates user answers deterministically BEFORE making any AI calls.
 * Goal: Resolve 60-80% of cases without AI involvement.
 */

export type EvaluationStatus = 'accept' | 'needs_probe' | 'needs_ai_classification'

export type ProbeCategory = 'too_short' | 'shallow' | 'unclear' | 'off_topic'

export interface EvaluationResult {
  status: EvaluationStatus
  probeCategory?: ProbeCategory
  reason?: string
}

export interface QuestionContext {
  questionId: string
  text: string
  type: 'short_text' | 'long_text' | 'multiple_choice' | 'multi_select' | 'likert'
  category: 'profiling' | 'open_ended' | 'scale'
  options?: { label: string; value: string }[]
  required?: boolean
}

export interface EvaluationInput {
  answer: string
  question: QuestionContext
  probeCount: number
  maxProbes?: number
}

// Patterns indicating user has said all they want (should ACCEPT, not probe)
const FINAL_ANSWER_PATTERNS = [
  /nothing (more |else )?(to )?(share|add|say|expand|tell)/i,
  /that'?s (all|it|everything)/i,
  /no(thing)? (more|else)/i,
  /can'?t (think of|remember) (anything|any)/i,
  /^no\.?$/i,  // Simple "no" to a probe question
  /^nope\.?$/i,
  /^not really\.?$/i,
  /i (don'?t|do not) (have|know) (anything|any)/i,
]

// Non-informative response patterns (first answer only - not after probing)
const NON_INFORMATIVE_PATTERNS = [
  /^(idk|i don'?t know|dunno|not sure|no idea)\.?$/i,
  /^(n\/?a|na|none|nothing|no comment)\.?$/i,
  /^(ok|okay|fine|good|alright|sure)\.?$/i,
  /^.{1,2}$/,  // Single or double characters
  /^[\s\d\W]+$/,  // Only whitespace, numbers, or punctuation
]

// Minimum word thresholds by category
const MIN_WORDS: Record<string, number> = {
  profiling: 1,
  open_ended: 10,
  scale: 1,
}

/**
 * Count words in a string
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

/**
 * Check if answer matches a scale/choice option
 */
function matchesOption(answer: string, options?: { label: string; value: string }[]): boolean {
  if (!options || options.length === 0) return false
  
  const normalizedAnswer = answer.toLowerCase().trim()
  
  return options.some(opt => 
    opt.label.toLowerCase() === normalizedAnswer ||
    opt.value.toLowerCase() === normalizedAnswer
  )
}

/**
 * Check if answer is non-informative based on patterns
 */
function isNonInformative(answer: string): boolean {
  const trimmed = answer.trim()
  
  // Exclude valid numeric ratings (e.g., "4", "5", "3 out of 5", "4/5")
  if (/^\d+(\s*(out of|\/)\s*\d+)?$/.test(trimmed)) {
    return false
  }
  
  return NON_INFORMATIVE_PATTERNS.some(pattern => pattern.test(trimmed))
}

/**
 * Check if answer indicates user has nothing more to say
 */
function isFinalAnswer(answer: string): boolean {
  const trimmed = answer.trim()
  return FINAL_ANSWER_PATTERNS.some(pattern => pattern.test(trimmed))
}

/**
 * Main evaluation function
 * 
 * Decision flow:
 * 1. Max probes reached → accept (move on)
 * 2. Empty answer → needs_probe
 * 3. Category-specific rules
 * 4. Non-informative patterns → needs_probe
 * 5. Inconclusive → needs_ai_classification
 */
export function evaluateAnswer(input: EvaluationInput): EvaluationResult {
  const { answer, question, probeCount, maxProbes = 2 } = input
  const trimmedAnswer = answer.trim()
  const wordCount = countWords(trimmedAnswer)

  // Rule 1: Max probes reached - accept and move on
  if (probeCount >= maxProbes) {
    return {
      status: 'accept',
      reason: 'max_probes_reached',
    }
  }

  // Rule 2: Empty answer
  if (trimmedAnswer.length === 0) {
    return {
      status: 'needs_probe',
      probeCategory: 'too_short',
      reason: 'empty_answer',
    }
  }

  // Rule 3: User indicates they have nothing more to say (after at least one probe)
  if (probeCount > 0 && isFinalAnswer(trimmedAnswer)) {
    return {
      status: 'accept',
      reason: 'user_final_answer',
    }
  }

  // Rule 3: Non-informative patterns (check before category rules)
  if (isNonInformative(trimmedAnswer)) {
    return {
      status: 'needs_probe',
      probeCategory: 'shallow',
      reason: 'non_informative_pattern',
    }
  }

  // Rule 4: Category-specific evaluation
  switch (question.category) {
    case 'profiling':
      // Profiling: Accept almost any answer (demographics, simple facts)
      if (wordCount >= MIN_WORDS.profiling) {
        return { status: 'accept', reason: 'profiling_sufficient' }
      }
      break

    case 'scale':
      // Scale/Likert: Must match an option or be a valid rating
      if (matchesOption(trimmedAnswer, question.options)) {
        return { status: 'accept', reason: 'matches_option' }
      }
      // Check for numeric ratings (e.g., "3", "5 out of 5")
      if (/^\d+(\s*(out of|\/)\s*\d+)?$/.test(trimmedAnswer)) {
        return { status: 'accept', reason: 'valid_rating' }
      }
      // Neutral responses might need probing (optional feature)
      break

    case 'open_ended':
      // Open-ended: Need substantial response
      if (wordCount >= MIN_WORDS.open_ended) {
        // Sufficient length - may still need AI to check quality
        return { status: 'needs_ai_classification', reason: 'check_quality' }
      }
      // Too short
      if (wordCount < MIN_WORDS.open_ended) {
        return {
          status: 'needs_probe',
          probeCategory: 'too_short',
          reason: 'below_minimum_words',
        }
      }
      break
  }

  // Rule 5: Inconclusive - need AI to classify
  return {
    status: 'needs_ai_classification',
    reason: 'inconclusive',
  }
}

/**
 * Quick check if answer needs any processing at all
 * Used for fast-path decisions
 */
export function shouldAcceptImmediately(input: EvaluationInput): boolean {
  const result = evaluateAnswer(input)
  return result.status === 'accept'
}
