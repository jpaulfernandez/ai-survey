'use client'

import React from 'react'
import { useRowLabel } from '@payloadcms/ui'

const QuestionRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<{
    questionId?: string
    text?: string
    type?: string
    dependsOnQuestion?: string
  }>()

  const questionText = data?.text || 'New Question'
  const truncatedText = questionText.length > 50 ? `${questionText.slice(0, 50)}...` : questionText
  const hasCondition = !!data?.dependsOnQuestion

  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <strong>Q{(rowNumber || 0) + 1}:</strong>
      <span>{truncatedText}</span>
      {hasCondition && (
        <span style={{
          fontSize: '11px',
          background: '#e0e7ff',
          color: '#4338ca',
          padding: '2px 6px',
          borderRadius: '4px',
        }}>
          Conditional
        </span>
      )}
    </span>
  )
}

export default QuestionRowLabel
