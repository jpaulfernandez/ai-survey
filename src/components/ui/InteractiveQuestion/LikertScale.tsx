'use client'

import React, { useState, useEffect } from 'react'

interface LikertScaleProps {
  options: { label: string; value: string }[]
  onSelect: (value: string) => void
  disabled?: boolean
  selectedValue?: string
}

export function LikertScale({ 
  options, 
  onSelect, 
  disabled = false,
  selectedValue 
}: LikertScaleProps) {
  const [pendingValue, setPendingValue] = useState<string | null>(null)

  // Default 1-5 scale if no options provided
  const scaleOptions = options.length > 0 ? options : [
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '4', value: '4' },
    { label: '5', value: '5' },
  ]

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
    <div className="likert-container">
      <div className="likert-scale">
        {scaleOptions.map((option) => (
          <button
            key={option.value}
            className={`likert-btn ${
              selectedValue === option.value ? 'selected' : ''
            } ${pendingValue === option.value ? 'pending' : ''}`}
            onClick={() => handleClick(option.value)}
            disabled={disabled}
            aria-pressed={selectedValue === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>
      
      {scaleOptions.length === 5 && !pendingValue && (
        <div className="likert-labels">
          <span>Not at all</span>
          <span>Very much</span>
        </div>
      )}

      {pendingValue && (
        <p className="confirm-hint">Tap again to confirm</p>
      )}

      <style jsx>{`
        .likert-container {
          margin-top: var(--space-3);
        }

        .likert-scale {
          display: flex;
          gap: var(--space-2);
          justify-content: center;
        }

        .likert-btn {
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: var(--white);
          border: 2px solid var(--border-light);
          border-radius: var(--radius-lg);
          font-size: var(--text-base);
          font-weight: var(--weight-semibold);
          color: var(--text-secondary);
          cursor: pointer;
          transition: all var(--transition-fast);
        }

        .likert-btn:hover:not(:disabled):not(.selected):not(.pending) {
          background: var(--teal-50);
          border-color: var(--teal-300);
          color: var(--primary);
          transform: translateY(-2px);
        }

        .likert-btn.pending {
          background: var(--primary-light, #fff3e0);
          border-color: var(--primary);
          color: var(--primary);
          transform: scale(1.1);
          animation: pulse-border 1.5s ease-in-out infinite;
        }

        .likert-btn.selected {
          background: var(--primary);
          border-color: var(--primary);
          color: white;
          transform: scale(1.1);
          box-shadow: var(--shadow-teal);
        }

        .likert-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
          transform: none;
        }

        .likert-labels {
          display: flex;
          justify-content: space-between;
          margin-top: var(--space-2);
          padding: 0 var(--space-1);
        }

        .likert-labels span {
          font-size: var(--text-xs);
          color: var(--text-muted);
        }

        .confirm-hint {
          text-align: center;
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
          .likert-btn {
            width: 40px;
            height: 40px;
            font-size: var(--text-sm);
          }
          
          .likert-scale {
            gap: var(--space-1);
          }
        }
      `}</style>
    </div>
  )
}
