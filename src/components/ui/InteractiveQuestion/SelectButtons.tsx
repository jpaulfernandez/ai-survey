'use client'

import React, { useState, useEffect } from 'react'

interface SelectButtonsProps {
  options: { label: string; value: string }[]
  onSelect: (value: string) => void
  disabled?: boolean
  selectedValue?: string
}

export function SelectButtons({ 
  options, 
  onSelect, 
  disabled = false,
  selectedValue 
}: SelectButtonsProps) {
  const [pendingValue, setPendingValue] = useState<string | null>(null)

  // Reset pending on disabled change (loading started)
  useEffect(() => {
    if (disabled) {
      setPendingValue(null)
    }
  }, [disabled])

  const handleClick = (value: string) => {
    if (disabled) return

    if (pendingValue === value) {
      // Second click - confirm and submit
      onSelect(value)
      setPendingValue(null)
    } else {
      // First click - show confirmation
      setPendingValue(value)
    }
  }

  return (
    <div className="select-buttons-container">
      <div className="select-buttons">
        {options.map((option) => (
          <button
            key={option.value}
            className={`select-btn ${
              selectedValue === option.value ? 'selected' : ''
            } ${pendingValue === option.value ? 'pending' : ''}`}
            onClick={() => handleClick(option.value)}
            disabled={disabled}
            aria-pressed={selectedValue === option.value}
          >
            {selectedValue === option.value && (
              <svg className="check-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
            {option.label}
          </button>
        ))}
      </div>

      {pendingValue && (
        <p className="confirm-hint">Tap again to confirm</p>
      )}

      <style jsx>{`
        .select-buttons-container {
          margin-top: var(--space-3);
        }

        .select-buttons {
          display: flex;
          flex-wrap: wrap;
          gap: var(--space-2);
        }

        .select-btn {
          display: inline-flex;
          align-items: center;
          gap: var(--space-2);
          padding: var(--space-2) var(--space-4);
          background: var(--quick-reply-bg);
          border: 1px solid var(--quick-reply-border);
          border-radius: var(--radius-full);
          font-size: var(--text-sm);
          font-weight: var(--weight-medium);
          color: var(--text-primary);
          cursor: pointer;
          transition: all var(--transition-fast);
          white-space: nowrap;
        }

        .select-btn:hover:not(:disabled):not(.selected):not(.pending) {
          background: var(--quick-reply-hover-bg);
          border-color: var(--quick-reply-hover-border);
          color: var(--primary);
        }

        .select-btn.pending {
          background: var(--primary-light, #fff3e0);
          border-color: var(--primary);
          color: var(--primary);
          animation: pulse-border 1.5s ease-in-out infinite;
        }

        .select-btn.selected {
          background: var(--quick-reply-selected-bg);
          border-color: var(--quick-reply-selected-bg);
          color: var(--quick-reply-selected-text);
        }

        .select-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .check-icon {
          flex-shrink: 0;
        }

        .confirm-hint {
          margin-top: var(--space-2);
          font-size: var(--text-xs);
          color: var(--primary);
          font-weight: var(--weight-medium);
          animation: fadeIn 0.2s ease-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 0 0 rgba(234, 88, 12, 0.4); }
          50% { box-shadow: 0 0 0 4px rgba(234, 88, 12, 0.1); }
        }

        @media (max-width: 640px) {
          .select-buttons {
            gap: var(--space-2);
          }
          
          .select-btn {
            padding: var(--space-2) var(--space-3);
            font-size: var(--text-xs);
          }
        }
      `}</style>
    </div>
  )
}
