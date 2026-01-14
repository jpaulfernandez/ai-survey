'use client'

import { useDocumentInfo } from '@payloadcms/ui'

export function CategoryHelp() {
  return (
    <div style={{
      backgroundColor: 'var(--theme-elevation-50)',
      padding: '0.75rem',
      borderRadius: '0.375rem',
      border: '1px solid var(--theme-elevation-200)',
      marginTop: '0.5rem',
    }}>
      <div style={{ 
        fontSize: '0.75rem', 
        fontWeight: '600',
        marginBottom: '0.5rem',
        color: 'var(--theme-text)',
      }}>
        🤖 AI Behavior Guide:
      </div>
      <ul style={{ 
        margin: 0,
        paddingLeft: '1.25rem',
        fontSize: '0.75rem',
        color: 'var(--theme-elevation-600)',
        lineHeight: '1.5',
      }}>
        <li><strong>Profiling:</strong> Demographics, contact info — AI collects data without probing</li>
        <li><strong>Open-Ended:</strong> Experiences, opinions — AI may ask up to 2 follow-up questions</li>
        <li><strong>Scale:</strong> Ratings, Likert scales — AI probes neutral/middle responses only</li>
      </ul>
    </div>
  )
}

export default CategoryHelp
