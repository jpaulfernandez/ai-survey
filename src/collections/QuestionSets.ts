import type { CollectionConfig } from 'payload'
import { nanoid } from 'nanoid'

export const QuestionSets: CollectionConfig = {
  slug: 'question-sets',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'updatedAt'],
    description: 'Reusable sets of survey questions with dependency logic',
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => !!user,
    delete: ({ req: { user } }) => !!user,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      admin: {
        description: 'Name for this question set (e.g., "Customer Feedback Questions")',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Optional description of what this question set covers',
      },
    },
    {
      name: 'questions',
      type: 'array',
      required: true,
      minRows: 1,
      admin: {
        description: 'Questions in this set (drag to reorder)',
        components: {
          RowLabel: '/components/admin/QuestionRowLabel',
        },
      },
      fields: [
        {
          name: 'questionId',
          type: 'text',
          required: true,
          admin: {
            readOnly: true,
            description: 'Unique identifier for this question',
          },
          hooks: {
            beforeValidate: [
              ({ value, operation }) => {
                if (!value) {
                  return `q-${nanoid(8)}`
                }
                return value
              },
            ],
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
          defaultValue: 'long_text',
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
            condition: (data, siblingData) =>
              siblingData?.type === 'multiple_choice' ||
              siblingData?.type === 'multi_select' ||
              siblingData?.type === 'likert',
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
          },
        },
        // Dependency fields
        {
          type: 'row',
          fields: [
            {
              name: 'dependsOnQuestion',
              type: 'text',
              admin: {
                width: '50%',
                description: 'Question ID this depends on (leave empty if always shown)',
                placeholder: 'e.g., q-abc12345',
              },
            },
            {
              name: 'dependsOnAnswer',
              type: 'text',
              admin: {
                width: '50%',
                description: 'Show only if parent answer matches this label',
                placeholder: 'e.g., Yes',
                condition: (data, siblingData) => !!siblingData?.dependsOnQuestion,
              },
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (!data?.questions) return data

        // Validate dependencies reference valid question IDs
        const questionIds = new Set(data.questions.map((q: { questionId: string }) => q.questionId))
        
        for (const question of data.questions) {
          if (question.dependsOnQuestion && !questionIds.has(question.dependsOnQuestion)) {
            throw new Error(
              `Question "${question.text}" depends on question ID "${question.dependsOnQuestion}" which doesn't exist in this set`
            )
          }

          // Validate options for choice-based questions
          const requiresOptions = ['multiple_choice', 'multi_select', 'likert'].includes(question.type)
          if (requiresOptions && (!question.options || question.options.length === 0)) {
            throw new Error(`Options are required for ${question.type} questions: "${question.text}"`)
          }
        }

        return data
      },
    ],
  },
}
