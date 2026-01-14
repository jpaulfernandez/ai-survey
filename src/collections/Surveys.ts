import type { CollectionConfig } from 'payload'
import { nanoid } from 'nanoid'

export const Surveys: CollectionConfig = {
  slug: 'surveys',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'updatedAt'],
    description: 'Manage AI-assisted interview surveys',
    components: {
      edit: {
        PreviewButton: '/components/admin/PublicLinkDisplay',
      },
    },
  },
  access: {
    read: () => true, // Public read for frontend
    create: ({ req: { user } }) => !!user,
    update: ({ req: { user } }) => !!user,
    delete: ({ req: { user } }) => !!user,
  },
  fields: [
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      admin: {
        description: 'Unique URL identifier for this survey',
        readOnly: true,
      },
      hooks: {
        beforeValidate: [
          ({ value, operation }) => {
            if (operation === 'create' && !value) {
              return `survey-${nanoid(10)}`
            }
            return value
          },
        ],
      },
    },
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: {
        description: 'Public survey title (visible to respondents)',
      },
    },
    {
      name: 'description',
      type: 'textarea',
      admin: {
        description: 'Public survey description (visible to respondents)',
      },
    },
    {
      name: 'researchObjective',
      type: 'textarea',
      required: true,
      admin: {
        description: '🔒 PRIVATE: Guides AI probing behavior. Never shown to respondents.',
        condition: (data, siblingData, { user }) => !!user,
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'draft',
      options: [
        { label: 'Draft', value: 'draft' },
        { label: 'Published', value: 'published' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: {
        description: 'Survey lifecycle status',
      },
    },
    {
      name: 'questions',
      type: 'relationship',
      relationTo: 'questions',
      hasMany: true,
      admin: {
        description: 'Questions in this survey',
      },
    },
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      admin: {
        readOnly: true,
        position: 'sidebar',
      },
      hooks: {
        beforeChange: [
          ({ req, operation, value }) => {
            if (operation === 'create' && req.user) {
              return req.user.id
            }
            return value
          },
        ],
      },
    },
  ],
  hooks: {
    beforeChange: [
      async ({ data, operation }) => {
        // Validate before publishing
        if (operation === 'update' && data.status === 'published') {
          if (!data.researchObjective || data.researchObjective.trim() === '') {
            throw new Error('Research Objective is required before publishing')
          }
          if (!data.questions || data.questions.length === 0) {
            throw new Error('At least one question is required before publishing')
          }
        }
        return data
      },
    ],
  },
}
