import { describe, it, expect } from 'vitest'
import { selectProbe, getFallbackProbe, buildProbeMessage, type ProbeHistory } from './probeTemplates'

describe('probeTemplates', () => {
  describe('selectProbe', () => {
    it('should select a probe for the given category', () => {
      const history: ProbeHistory = {}
      const { probe, updatedHistory } = selectProbe('shallow', 'q-1', history)
      
      expect(probe).toBeTruthy()
      expect(typeof probe).toBe('string')
      expect(updatedHistory['q-1']).toContain(probe)
    })

    it('should avoid recently used probes (round-robin)', () => {
      const history: ProbeHistory = {
        'q-1': ['Can you describe a specific moment or example?'],
      }
      const { probe, updatedHistory } = selectProbe('shallow', 'q-1', history)
      
      // Should pick a different probe
      expect(probe).not.toBe('Can you describe a specific moment or example?')
      expect(updatedHistory['q-1'].length).toBe(2)
    })

    it('should cycle back to first probe when all used', () => {
      const history: ProbeHistory = {
        'q-1': [
          'Can you describe a specific moment or example?',
          'What stood out to you most about that?',
          'Could you tell me more about what you mean?',
          "That's interesting. What made you feel that way?",
        ],
      }
      const { probe } = selectProbe('shallow', 'q-1', history)
      
      // Should cycle back to first probe in the new template
      expect(probe).toBe('Thanks for sharing! Can you think of a specific example or moment that comes to mind?')
    })

    it('should track separate history per question', () => {
      let history: ProbeHistory = {}
      
      const result1 = selectProbe('shallow', 'q-1', history)
      history = result1.updatedHistory
      
      const result2 = selectProbe('shallow', 'q-2', history)
      
      // Different questions can have the same probe
      expect(result1.probe).toBe(result2.probe)
      expect(result2.updatedHistory['q-1'].length).toBe(1)
      expect(result2.updatedHistory['q-2'].length).toBe(1)
    })
  })

  describe('getFallbackProbe', () => {
    it('should return a fallback probe', () => {
      const { probe } = getFallbackProbe('q-1', {})
      
      expect(probe).toBeTruthy()
      expect(typeof probe).toBe('string')
    })

    it('should avoid recently used fallbacks', () => {
      const history: ProbeHistory = {
        'q-1': ['Could you tell me more about that?'],
      }
      const { probe } = getFallbackProbe('q-1', history)
      
      expect(probe).not.toBe('Could you tell me more about that?')
    })
  })

  describe('buildProbeMessage', () => {
    it('should return probe as-is by default', () => {
      const message = buildProbeMessage('Can you elaborate?')
      expect(message).toBe('Can you elaborate?')
    })

    it('should add acknowledgment prefix when requested', () => {
      const message = buildProbeMessage('Can you elaborate?', { acknowledgePrevious: true })
      expect(message).toBe('I see. Can you elaborate?')
    })
  })
})
