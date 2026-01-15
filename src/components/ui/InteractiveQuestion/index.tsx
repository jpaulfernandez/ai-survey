'use client'

import React from 'react'
import { SelectButtons } from './SelectButtons'
import { MultiSelectCheckboxes } from './MultiSelectCheckboxes'
import { LikertScale } from './LikertScale'

export type QuestionType = 'short_text' | 'long_text' | 'multiple_choice' | 'multi_select' | 'likert'

interface InteractiveQuestionProps {
  questionType: QuestionType
  options?: { label: string; value: string }[]
  onAnswer: (answer: string | string[]) => void
  disabled?: boolean
  selectedValue?: string | string[]
}

/**
 * Renders the appropriate interactive UI component based on question type.
 * - multiple_choice → SelectButtons (single selection)
 * - multi_select → MultiSelectCheckboxes (multiple selection)
 * - likert → LikertScale (1-5 rating)
 * - short_text/long_text → null (use regular text input)
 */
export function InteractiveQuestion({ 
  questionType, 
  options = [],
  onAnswer,
  disabled = false,
  selectedValue
}: InteractiveQuestionProps) {
  
  // Text questions don't get interactive components
  if (questionType === 'short_text' || questionType === 'long_text') {
    return null
  }

  // Need options for interactive components
  if (options.length === 0 && questionType !== 'likert') {
    return null
  }

  switch (questionType) {
    case 'multiple_choice':
      return (
        <SelectButtons
          options={options}
          onSelect={(value) => onAnswer(value)}
          disabled={disabled}
          selectedValue={typeof selectedValue === 'string' ? selectedValue : undefined}
        />
      )
    
    case 'multi_select':
      return (
        <MultiSelectCheckboxes
          options={options}
          onSubmit={(values) => onAnswer(values)}
          disabled={disabled}
          submittedValues={Array.isArray(selectedValue) ? selectedValue : undefined}
        />
      )
    
    case 'likert':
      return (
        <LikertScale
          options={options}
          onSelect={(value) => onAnswer(value)}
          disabled={disabled}
          selectedValue={typeof selectedValue === 'string' ? selectedValue : undefined}
        />
      )
    
    default:
      return null
  }
}

// Re-export individual components
export { SelectButtons } from './SelectButtons'
export { MultiSelectCheckboxes } from './MultiSelectCheckboxes'
export { LikertScale } from './LikertScale'
