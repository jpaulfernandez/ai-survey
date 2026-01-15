/**
 * Probe Template System
 * 
 * Predefined, neutral probe library to avoid generating probes with AI.
 * Uses round-robin selection to avoid repetition.
 */

import type { ProbeCategory } from './answerEvaluator'

// Probe templates organized by category
const PROBE_TEMPLATES: Record<ProbeCategory, string[]> = {
  too_short: [
    "Thanks for that. Could you expand on your answer a bit?",
    "I'd appreciate a bit more detail if you're comfortable sharing.",
    "That's helpful. Is there anything else you'd like to add?",
    "Could you tell me a little more about that?",
  ],
  shallow: [
    "Can you describe a specific moment or example?",
    "What stood out to you most about that?",
    "Could you tell me more about what you mean?",
    "That's interesting. What made you feel that way?",
  ],
  unclear: [
    "Can you clarify what you meant by that?",
    "I want to make sure I understand - could you elaborate?",
    "Could you explain that in a different way?",
    "I'm not quite following - could you help me understand better?",
  ],
  off_topic: [
    "That's interesting. Could you relate this back to the question?",
    "I'd love to hear more about that in relation to the survey topic.",
    "Thanks for sharing. Now, regarding the original question...",
    "I appreciate that context. How does this connect to what we were discussing?",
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
