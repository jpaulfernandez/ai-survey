import type { CollectionConfig } from 'payload'

export const Questions: CollectionConfig = {
  slug: 'questions',
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'type', 'category', 'required'],
    description: 'Survey questions with AI behavior configuration',
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => !!user,
    delete: ({ req: { user } }) => !!user,
  },
  fields: [
    {
      name: 'survey',
      type: 'relationship',
      relationTo: 'surveys',
      required: true,
      admin: {
        description: 'Parent survey',
      },
    },
    {
      name: 'order',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: {
        description: 'Display order in survey',
      },
    },
    {
      name: 'text',
      type: 'text',
      required: true,
      admin: {
        description: 'Question text shown to respondents',
      },
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Short Text', value: 'short_text' },
        { label: 'Long Text (Paragraph)', value: 'long_text' },
        { label: 'Multiple Choice (Single)', value: 'multiple_choice' },
        { label: 'Multiple Choice (Multi-select)', value: 'multi_select' },
        { label: 'Likert Scale', value: 'likert' },
      ],
      admin: {
        description: 'Expected answer format',
      },
    },
    {
      name: 'options',
      type: 'array',
      admin: {
        description: 'Options for multiple choice or Likert scale questions',
        condition: (data) => 
          data.type === 'multiple_choice' || 
          data.type === 'multi_select' || 
          data.type === 'likert',
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          required: true,
        },
        {
          name: 'value',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'required',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'Is this question required?',
      },
    },
    {
      name: 'category',
      type: 'select',
      required: true,
      defaultValue: 'open_ended',
      options: [
        { 
          label: 'Profiling (Demographics)', 
          value: 'profiling',
        },
        { 
          label: 'Open-Ended (Experiences, Opinions)', 
          value: 'open_ended',
        },
        { 
          label: 'Scale (Ratings, Likert)', 
          value: 'scale',
        },
      ],
      admin: {
        description: 'AI Behavior: Profiling = No probing | Open-Ended = Up to 2 follow-ups | Scale = Probe neutral responses',
        components: {
          afterInput: ['/components/admin/CategoryHelp'],
        },
      },
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        if (!data) return data
        
        // Validate options for choice-based questions
        if (operation === 'create' || operation === 'update') {
          const requiresOptions = ['multiple_choice', 'multi_select', 'likert'].includes(data.type)
          
          if (requiresOptions && (!data.options || data.options.length === 0)) {
            throw new Error(`Options are required for ${data.type} questions`)
          }
        }
        return data
      },
    ],
  },
}
