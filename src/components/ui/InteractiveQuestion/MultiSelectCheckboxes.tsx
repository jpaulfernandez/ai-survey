'use client'

import React, { useState } from 'react'

interface MultiSelectCheckboxesProps {
  options: { label: string; value: string }[]
  onSubmit: (values: string[]) => void
  disabled?: boolean
  submittedValues?: string[]
}

export function MultiSelectCheckboxes({ 
  options, 
  onSubmit, 
  disabled = false,
  submittedValues
}: MultiSelectCheckboxesProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set(submittedValues || []))
  const isSubmitted = !!submittedValues

  const toggleOption = (value: string) => {
    if (disabled || isSubmitted) return
    
    const newSelected = new Set(selected)
    if (newSelected.has(value)) {
      newSelected.delete(value)
    } else {
      newSelected.add(value)
    }
    setSelected(newSelected)
  }

  const handleSubmit = () => {
    if (selected.size > 0) {
      onSubmit(Array.from(selected))
    }
  }

  return (
    <div className="multiselect-container">
      <div className="checkbox-list">
        {options.map((option) => (
          <label 
            key={option.value} 
            className={`checkbox-item ${selected.has(option.value) ? 'checked' : ''} ${isSubmitted ? 'submitted' : ''}`}
          >
            <input
              type="checkbox"
              checked={selected.has(option.value)}
              onChange={() => toggleOption(option.value)}
              disabled={disabled || isSubmitted}
            />
            <span className="checkbox-custom">
              {selected.has(option.value) && (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </span>
            <span className="checkbox-label">{option.label}</span>
          </label>
        ))}
      </div>
      
      {!isSubmitted && (
        <button
          className="continue-btn"
          onClick={handleSubmit}
          disabled={disabled || selected.size === 0}
        >
          Continue
        </button>
      )}

      <style jsx>{`
        .multiselect-container {
          margin-top: var(--space-3);
        }

        .checkbox-list {
          display: flex;
          flex-direction: column;
          gap: var(--space-2);
        }

        .checkbox-item {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          background: var(--white);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-lg);
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .checkbox-item:hover:not(.submitted) {
          background: var(--gray-50);
          border-color: var(--border-medium);
        }

        .checkbox-item.checked:not(.submitted) {
          background: var(--teal-50);
          border-color: var(--teal-200);
        }

        .checkbox-item.submitted {
          cursor: default;
          opacity: 0.8;
        }

        .checkbox-item.submitted.checked {
          background: var(--teal-50);
          border-color: var(--teal-300);
        }

        .checkbox-item input {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }

        .checkbox-custom {
          width: 20px;
          height: 20px;
          border: 2px solid var(--border-medium);
          border-radius: var(--radius-sm);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-fast);
          flex-shrink: 0;
        }

        .checkbox-item.checked .checkbox-custom {
          background: var(--primary);
          border-color: var(--primary);
          color: white;
        }

        .checkbox-label {
          font-size: var(--text-sm);
          color: var(--text-primary);
        }

        .continue-btn {
          margin-top: var(--space-4);
          padding: var(--space-3) var(--space-6);
          background: var(--gradient-primary);
          border: none;
          border-radius: var(--radius-full);
          font-size: var(--text-sm);
          font-weight: var(--weight-semibold);
          color: white;
          cursor: pointer;
          transition: all var(--transition-fast);
          box-shadow: var(--shadow-teal);
        }

        .continue-btn:hover:not(:disabled) {
          background: var(--gradient-primary-hover);
          transform: translateY(-1px);
          box-shadow: var(--shadow-teal-lg);
        }

        .continue-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          transform: none;
        }

        @media (max-width: 640px) {
          .checkbox-item {
            padding: var(--space-3);
          }
          
          .checkbox-label {
            font-size: var(--text-xs);
          }
        }
      `}</style>
    </div>
  )
}
