/**
 * AI Prober - Contextual Probe Generation
 * 
 * Uses AI to decide whether to probe and craft contextual follow-up questions.
 * Replaces template-based probing for more natural conversations.
 */

import { GoogleGenerativeAI } from '@google/generative-ai'

export interface ProbeDecision {
  shouldProbe: boolean
  probeMessage?: string  // AI-crafted probe if shouldProbe is true
  reason: 'sufficient' | 'shallow' | 'unclear' | 'off_topic' | 'user_done' | 'max_probes' | 'profiling'
}

export interface ProbeInput {
  question: string
  answer: string
  questionCategory: 'profiling' | 'open_ended' | 'scale'
  probeCount: number
  maxProbes?: number
  apiKey: string
}

// AI prompt for probe decision and generation
const PROBE_PROMPT = `You are a warm, professional interviewer conducting a survey. Given the question and the user's answer, decide if you need a follow-up probe to get more depth.

RULES:
1. If the answer adequately addresses the question, return {"shouldProbe": false, "reason": "sufficient"}
2. If the answer is brief but you sense the user could share more, craft a warm follow-up
3. If the user says "that's all", "nothing more", "no", etc., respect it and return {"shouldProbe": false, "reason": "user_done"}
4. Keep probe questions under 20 words, warm and conversational
5. Don't repeat what the user said - build on it naturally
6. Avoid generic phrases like "tell me more" - be specific to what they shared

Question: "{question}"
Category: {category}
User's answer: "{answer}"
Times already probed: {probeCount}

Respond ONLY with valid JSON (no markdown):
{"shouldProbe": boolean, "probeMessage": "your follow-up if probing", "reason": "sufficient|shallow|unclear|off_topic|user_done"}`

/**
 * Generate AI-driven probe decision and message
 */
export async function generateAIProbe(input: ProbeInput): Promise<ProbeDecision> {
  const { question, answer, questionCategory, probeCount, maxProbes = 2, apiKey } = input

  // Fast-path: Profiling questions never probe
  if (questionCategory === 'profiling') {
    return {
      shouldProbe: false,
      reason: 'profiling',
    }
  }

  // Fast-path: Max probes reached
  if (probeCount >= maxProbes) {
    return {
      shouldProbe: false,
      reason: 'max_probes',
    }
  }

  // Fast-path: User signals they're done (rule-based check)
  const donePatterns = [
    /^no\.?$/i,
    /^nope\.?$/i,
    /nothing (more|else)/i,
    /that'?s (all|it|everything)/i,
    /^not really\.?$/i,
    /i (don'?t|do not) have/i,
  ]
  if (donePatterns.some(p => p.test(answer.trim()))) {
    return {
      shouldProbe: false,
      reason: 'user_done',
    }
  }

  // Use AI to decide and craft probe
  if (!apiKey) {
    // No API key - default to no probe
    return {
      shouldProbe: false,
      reason: 'sufficient',
    }
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

    const prompt = PROBE_PROMPT
      .replace('{question}', question)
      .replace('{category}', questionCategory)
      .replace('{answer}', answer)
      .replace('{probeCount}', String(probeCount))

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens: 100,
        temperature: 0.7, // More creative for natural conversation
      },
    })

    const responseText = result.response.text().trim()
    
    // Parse JSON response
    try {
      // Clean up response - remove markdown code fences if present
      const cleanJson = responseText
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim()
      
      const parsed = JSON.parse(cleanJson)
      
      return {
        shouldProbe: Boolean(parsed.shouldProbe),
        probeMessage: parsed.probeMessage || undefined,
        reason: parsed.reason || (parsed.shouldProbe ? 'shallow' : 'sufficient'),
      }
    } catch {
      // JSON parse failed - try to extract meaning
      if (responseText.toLowerCase().includes('"shouldprobe": false') || 
          responseText.toLowerCase().includes('"shouldprobe":false')) {
        return { shouldProbe: false, reason: 'sufficient' }
      }
      // Default: assume sufficient
      return { shouldProbe: false, reason: 'sufficient' }
    }
  } catch (error) {
    console.error('AI probe generation error:', error)
    // On error, don't probe
    return {
      shouldProbe: false,
      reason: 'sufficient',
    }
  }
}

/**
 * Generate acknowledgment + next question message
 */
export function buildAcknowledgmentMessage(nextQuestionText: string | null): string {
  const acks = ['Got it.', 'Understood.', 'Makes sense.', 'Okay.', 'Right.']
  const ack = acks[Math.floor(Math.random() * acks.length)]
  
  if (!nextQuestionText) {
    return "All done! Your responses have been recorded. 🎉"
  }
  
  return `${ack}\n\n${nextQuestionText}`
}
