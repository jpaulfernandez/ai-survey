import type { CollectionConfig } from 'payload'

export const Responses: CollectionConfig = {
  slug: 'responses',
  admin: {
    useAsTitle: 'id',
    defaultColumns: ['session', 'questionId', 'originalAnswer', 'followUpCount', 'wordCount', 'createdAt'],
    description: 'Individual responses to survey questions',
    group: 'Responses',
  },
  access: {
    read: () => true, // Public read for session context
    create: () => true, // Anonymous response creation
    update: () => true, // Allow response updates during interview
    delete: ({ req: { user } }) => !!user, // Admin only delete
  },
  fields: [
    {
      name: 'session',
      type: 'relationship',
      relationTo: 'sessions',
      required: true,
      index: true,
      admin: {
        description: 'Parent session',
      },
    },
    {
      name: 'questionId',
      type: 'text',
      required: true,
      index: true,
      admin: {
        description: 'Question ID from the question set',
      },
    },
    {
      name: 'questionText',
      type: 'text',
      admin: {
        description: 'Original question text (for reference)',
      },
    },
    {
      name: 'originalAnswer',
      type: 'textarea',
      admin: {
        description: 'First answer given by respondent',
      },
    },
    {
      name: 'finalAnswer',
      type: 'textarea',
      admin: {
        description: 'Last answer after any follow-ups',
      },
    },
    {
      name: 'followUpCount',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Number of AI follow-up questions asked',
      },
    },
    {
      name: 'skipped',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Whether this question was skipped',
      },
    },
    {
      name: 'skippedReason',
      type: 'select',
      options: [
        { label: 'Dependency not met', value: 'dependency' },
        { label: 'User skipped', value: 'user' },
      ],
      admin: {
        description: 'Reason question was skipped',
        condition: (data) => data?.skipped,
      },
    },
    {
      name: 'chatLog',
      type: 'array',
      admin: {
        description: 'Full chat transcript for this question',
      },
      fields: [
        {
          name: 'role',
          type: 'select',
          required: true,
          options: [
            { label: 'AI Interviewer', value: 'ai' },
            { label: 'User', value: 'user' },
          ],
        },
        {
          name: 'content',
          type: 'textarea',
          required: true,
        },
        {
          name: 'timestamp',
          type: 'date',
          required: true,
        },
      ],
    },
    {
      name: 'wordCount',
      type: 'number',
      admin: {
        description: 'Word count of final answer (for quality scoring)',
        readOnly: true,
      },
    },
    {
      name: 'qualityFlag',
      type: 'select',
      options: [
        { label: 'Valid', value: 'valid' },
        { label: 'Low Quality', value: 'low_quality' },
        { label: 'Gibberish', value: 'gibberish' },
      ],
      admin: {
        description: 'Quality assessment of this specific response',
      },
    },
  ],
  hooks: {
    beforeChange: [
      ({ data }) => {
        // Calculate word count for final answer
        if (data.finalAnswer) {
          data.wordCount = data.finalAnswer.trim().split(/\s+/).filter(Boolean).length
        } else if (data.originalAnswer) {
          data.wordCount = data.originalAnswer.trim().split(/\s+/).filter(Boolean).length
        }
        return data
      },
    ],
  },
}
