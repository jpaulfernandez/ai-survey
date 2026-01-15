/**
 * Lightweight AI Classifier
 * 
 * Only called when rule-based evaluation is inconclusive.
 * Uses minimal tokens for classification only (not generation).
 */

import { GoogleGenerativeAI } from '@google/generative-ai'
import type { ProbeCategory } from './answerEvaluator'

// Classification results that map to probe categories
export type AIClassification = 'sufficient' | 'shallow' | 'unclear' | 'off_topic'

export interface ClassificationInput {
  question: string
  questionCategory: 'profiling' | 'open_ended' | 'scale'
  answer: string
}

export interface ClassificationResult {
  classification: AIClassification
  tokenCount?: number
}

// Map AI classifications to probe categories
const CLASSIFICATION_TO_PROBE: Record<AIClassification, ProbeCategory | null> = {
  sufficient: null, // No probe needed
  shallow: 'shallow',
  unclear: 'unclear',
  off_topic: 'off_topic',
}

// Minimal classification prompt (optimized for token efficiency)
const CLASSIFICATION_PROMPT = `Classify this survey answer quality. Respond with ONLY one word: sufficient, shallow, unclear, or off_topic.

Question type: {category}
Question: "{question}"
Answer: "{answer}"

Classification:`

/**
 * Classify an answer using minimal AI tokens
 * 
 * @returns Classification result or null if AI call fails
 */
export async function classifyAnswer(
  input: ClassificationInput,
  apiKey: string
): Promise<ClassificationResult | null> {
  if (!apiKey) {
    console.warn('AI Classifier: No API key provided')
    return null
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' })

    const prompt = CLASSIFICATION_PROMPT
      .replace('{category}', input.questionCategory)
      .replace('{question}', input.question)
      .replace('{answer}', input.answer)

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 10, // Only need one word
        temperature: 0.1,   // Low temperature for consistent classification
      },
    })

    const responseText = result.response.text().trim().toLowerCase()
    
    // Parse the classification
    const validClassifications: AIClassification[] = ['sufficient', 'shallow', 'unclear', 'off_topic']
    const classification = validClassifications.find(c => responseText.includes(c))

    if (!classification) {
      console.warn('AI Classifier: Unexpected response:', responseText)
      return null
    }

    return {
      classification,
      tokenCount: prompt.length / 4 + 10, // Rough estimate
    }
  } catch (error) {
    console.error('AI Classifier error:', error)
    return null
  }
}

/**
 * Get probe category from AI classification
 */
export function getProbeFromClassification(classification: AIClassification): ProbeCategory | null {
  return CLASSIFICATION_TO_PROBE[classification]
}

/**
 * Check if classification indicates answer is sufficient
 */
export function isSufficient(classification: AIClassification): boolean {
  return classification === 'sufficient'
}
