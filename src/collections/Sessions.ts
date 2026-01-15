import type { CollectionConfig } from 'payload'
import { nanoid } from 'nanoid'

export const Sessions: CollectionConfig = {
  slug: 'sessions',
  admin: {
    useAsTitle: 'sessionId',
    defaultColumns: ['sessionId', 'survey', 'status', 'qualityTag', 'completedAt', 'createdAt'],
    description: 'Interview sessions from respondents',
    group: 'Responses',
  },
  access: {
    read: () => true, // Public read for session resume
    create: () => true, // Anonymous session creation
    update: () => true, // Allow session updates from frontend
    delete: ({ req: { user } }) => !!user, // Admin only delete
  },
  fields: [
    {
      name: 'sessionId',
      type: 'text',
      unique: true,
      admin: {
        readOnly: true,
        description: 'Unique session identifier',
      },
    },
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'surveys',
      required: true,
      admin: {
        description: 'Survey being taken',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'in_progress',
      options: [
        { label: 'In Progress', value: 'in_progress' },
        { label: 'Completed', value: 'completed' },
        { label: 'Abandoned', value: 'abandoned' },
      ],
      admin: {
        description: 'Session status',
      },
    },
    {
      name: 'currentQuestionIndex',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Legacy: Current question in the survey flow',
      },
    },
    {
      name: 'currentQuestionId',
      type: 'text',
      admin: {
        description: 'Current question ID being asked',
      },
    },
    {
      name: 'answeredQuestions',
      type: 'json',
      admin: {
        description: 'Array of answered questions: { questionId, answer, skipped }[]',
      },
    },
    {
      name: 'followUpCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Number of follow-ups for current question',
      },
    },
    {
      name: 'probeHistory',
      type: 'json',
      admin: {
        description: 'Tracks used probes per question: { [questionId]: string[] }',
      },
    },
    {
      name: 'aiCallCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Total AI API calls made for this session',
      },
    },
    {
      name: 'consentGiven',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Whether respondent consented to AI interview',
      },
    },
    {
      name: 'consentTimestamp',
      type: 'date',
      admin: {
        description: 'When consent was given',
      },
    },
    {
      name: 'respondentEmail',
      type: 'email',
      admin: {
        description: 'Respondent email (if collected)',
      },
    },
    {
      name: 'qualityTag',
      type: 'select',
      options: [
        { label: 'High Effort', value: 'high' },
        { label: 'Medium Effort', value: 'medium' },
        { label: 'Low Effort', value: 'low' },
      ],
      admin: {
        description: 'Auto-calculated based on response word counts',
        position: 'sidebar',
      },
    },
    {
      name: 'aiSummary',
      type: 'textarea',
      admin: {
        description: 'AI-generated summary of the session (3-5 sentences)',
        position: 'sidebar',
      },
    },
    {
      name: 'hasContradictions',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'AI detected contradictions in responses',
        position: 'sidebar',
      },
    },
    {
      name: 'lastActivityAt',
      type: 'date',
      admin: {
        description: 'Last activity timestamp for abandonment detection',
      },
    },
    {
      name: 'completedAt',
      type: 'date',
      admin: {
        description: 'When the session was completed',
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data, operation }) => {
        // Auto-generate sessionId on create
        if (operation === 'create' && !data.sessionId) {
          data.sessionId = `session-${nanoid(16)}`
        }
        
        // Update last activity timestamp
        data.lastActivityAt = new Date().toISOString()
        
        // Auto-set completion timestamp
        if (data.status === 'completed' && !data.completedAt) {
          data.completedAt = new Date().toISOString()
        }
        return data
      },
    ],
  },
}
