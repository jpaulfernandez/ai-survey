import { describe, it, expect } from 'vitest'
import { evaluateAnswer, shouldAcceptImmediately, type EvaluationInput } from './answerEvaluator'

describe('answerEvaluator', () => {
  const makeInput = (overrides: Partial<EvaluationInput>): EvaluationInput => ({
    answer: 'Test answer',
    question: {
      questionId: 'q-test',
      text: 'What is your experience?',
      type: 'long_text',
      category: 'open_ended',
    },
    probeCount: 0,
    maxProbes: 2,
    ...overrides,
  })

  describe('empty answers', () => {
    it('should return needs_probe for empty answer', () => {
      const result = evaluateAnswer(makeInput({ answer: '' }))
      expect(result.status).toBe('needs_probe')
      expect(result.probeCategory).toBe('too_short')
      expect(result.reason).toBe('empty_answer')
    })

    it('should return needs_probe for whitespace-only answer', () => {
      const result = evaluateAnswer(makeInput({ answer: '   ' }))
      expect(result.status).toBe('needs_probe')
      expect(result.probeCategory).toBe('too_short')
    })
  })

  describe('max probes reached', () => {
    it('should accept when max probes reached', () => {
      const result = evaluateAnswer(makeInput({ probeCount: 2, answer: 'ok' }))
      expect(result.status).toBe('accept')
      expect(result.reason).toBe('max_probes_reached')
    })
  })

  describe('profiling category', () => {
    it('should accept profiling answers with 1+ words', () => {
      const result = evaluateAnswer(makeInput({
        answer: 'Male',
        question: {
          questionId: 'q-test',
          text: 'What is your gender?',
          type: 'short_text',
          category: 'profiling',
        },
      }))
      expect(result.status).toBe('accept')
      expect(result.reason).toBe('profiling_sufficient')
    })
  })

  describe('scale category', () => {
    it('should accept when answer matches an option', () => {
      const result = evaluateAnswer(makeInput({
        answer: 'Satisfied',
        question: {
          questionId: 'q-test',
          text: 'How satisfied are you?',
          type: 'likert',
          category: 'scale',
          options: [
            { label: 'Very Satisfied', value: '5' },
            { label: 'Satisfied', value: '4' },
            { label: 'Neutral', value: '3' },
          ],
        },
      }))
      expect(result.status).toBe('accept')
      expect(result.reason).toBe('matches_option')
    })

    it('should accept numeric ratings', () => {
      const result = evaluateAnswer(makeInput({
        answer: '4',
        question: {
          questionId: 'q-test',
          text: 'Rate 1-5',
          type: 'likert',
          category: 'scale',
          options: [],
        },
      }))
      expect(result.status).toBe('accept')
      expect(result.reason).toBe('valid_rating')
    })
  })

  describe('open_ended category', () => {
    it('should needs_probe for short answers (<10 words)', () => {
      const result = evaluateAnswer(makeInput({
        answer: 'It was okay I guess',
        question: {
          questionId: 'q-test',
          text: 'Describe your experience',
          type: 'long_text',
          category: 'open_ended',
        },
      }))
      expect(result.status).toBe('needs_probe')
      expect(result.probeCategory).toBe('too_short')
    })

    it('should needs_ai_classification for longer answers', () => {
      const result = evaluateAnswer(makeInput({
        answer: 'I really enjoyed the experience because it was very helpful and the team was supportive throughout the process',
        question: {
          questionId: 'q-test',
          text: 'Describe your experience',
          type: 'long_text',
          category: 'open_ended',
        },
      }))
      expect(result.status).toBe('needs_ai_classification')
    })
  })

  describe('non-informative patterns', () => {
    const nonInformativeAnswers = ['idk', "I don't know", 'n/a', 'N/A', 'none', 'ok', 'x', 'maybe']

    nonInformativeAnswers.forEach(answer => {
      it(`should needs_probe for "${answer}"`, () => {
        const result = evaluateAnswer(makeInput({
          answer,
          question: {
            questionId: 'q-test',
            text: 'Any feedback?',
            type: 'short_text',
            category: 'profiling',
          },
        }))
        expect(result.status).toBe('needs_probe')
      })
    })
  })

  describe('shouldAcceptImmediately', () => {
    it('should return true for acceptable answers', () => {
      const result = shouldAcceptImmediately(makeInput({
        answer: 'John',
        question: {
          questionId: 'q-test',
          text: 'What is your name?',
          type: 'short_text',
          category: 'profiling',
        },
      }))
      expect(result).toBe(true)
    })

    it('should return false for probe-needed answers', () => {
      const result = shouldAcceptImmediately(makeInput({ answer: '' }))
      expect(result).toBe(false)
    })
  })
})
