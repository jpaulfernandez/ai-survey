/**
 * Probe Template System
 * 
 * Predefined, neutral probe library to avoid generating probes with AI.
 * Uses round-robin selection to avoid repetition.
 */

import type { ProbeCategory } from './answerEvaluator'

// Probe templates organized by category - warm and conversational
const PROBE_TEMPLATES: Record<ProbeCategory, string[]> = {
  too_short: [
    "I appreciate you sharing that! Could you tell me a bit more about your experience?",
    "Thanks for that response. I'm curious to hear more - any other thoughts you'd like to share?",
    "Got it! If there's anything else you'd like to add, I'm all ears. Otherwise, just say 'that's all' and we'll move on!",
    "That's helpful! Feel free to share more if you'd like, or let me know if you're ready to continue.",
  ],
  shallow: [
    "Thanks for sharing! Can you think of a specific example or moment that comes to mind?",
    "I'd love to understand better - what stood out to you most about that?",
    "That's interesting! Is there a particular experience that shaped your view on this?",
    "Got it! What made you feel that way? Feel free to share as much or as little as you'd like.",
  ],
  unclear: [
    "Thanks! I want to make sure I understand you correctly - could you help me by explaining a bit more?",
    "I appreciate the response! Could you clarify what you meant by that?",
    "Interesting! I'd love to understand better - could you put that in different words?",
    "Thanks for that. Just to make sure I'm following along - could you elaborate a bit?",
  ],
  off_topic: [
    "That's really interesting context! Could you also share how this relates to the question?",
    "I appreciate you sharing that! Let's circle back - what are your thoughts on the original question?",
    "Thanks for the background! Now, thinking about the question specifically...",
    "Good to know! How does that connect to what we were discussing?",
  ],
}

// Generic fallback probes when AI classification fails
const FALLBACK_PROBES = [
  "Could you tell me more about that?",
  "Thanks for sharing. Is there anything you'd like to add?",
  "I'd love to hear a bit more if you're comfortable.",
]

/**
 * Track which probes have been used per question to enable round-robin
 */
export type ProbeHistory = Record<string, string[]>

/**
 * Select a probe for a given category, avoiding recently used ones
 */
export function selectProbe(
  category: ProbeCategory,
  questionId: string,
  probeHistory: ProbeHistory
): { probe: string; updatedHistory: ProbeHistory } {
  const templates = PROBE_TEMPLATES[category] || FALLBACK_PROBES
  const usedProbes = probeHistory[questionId] || []

  // Find first unused probe
  let selectedProbe = templates.find(probe => !usedProbes.includes(probe))

  // If all used, cycle back to first
  if (!selectedProbe) {
    selectedProbe = templates[0]
  }

  // Update history
  const updatedHistory: ProbeHistory = {
    ...probeHistory,
    [questionId]: [...usedProbes, selectedProbe],
  }

  return {
    probe: selectedProbe,
    updatedHistory,
  }
}

/**
 * Get a fallback probe for when AI classification fails
 */
export function getFallbackProbe(
  questionId: string,
  probeHistory: ProbeHistory
): { probe: string; updatedHistory: ProbeHistory } {
  const usedProbes = probeHistory[questionId] || []

  let selectedProbe = FALLBACK_PROBES.find(probe => !usedProbes.includes(probe))
  if (!selectedProbe) {
    selectedProbe = FALLBACK_PROBES[0]
  }

  const updatedHistory: ProbeHistory = {
    ...probeHistory,
    [questionId]: [...usedProbes, selectedProbe],
  }

  return {
    probe: selectedProbe,
    updatedHistory,
  }
}

/**
 * Build a full probe message with optional context
 */
export function buildProbeMessage(
  probe: string,
  options?: { acknowledgePrevious?: boolean }
): string {
  if (options?.acknowledgePrevious) {
    return `I see. ${probe}`
  }
  return probe
}

/**
 * Get all available probe categories
 */
export function getProbeCategories(): ProbeCategory[] {
  return Object.keys(PROBE_TEMPLATES) as ProbeCategory[]
}
