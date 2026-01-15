import 'dotenv/config'
import { getPayload } from 'payload'
import configPromise from '../payload.config'

async function seed() {
  const payload = await getPayload({ config: configPromise })

  console.log('🌱 Seeding database...')

  // Create Question Set
  const questionSet = await payload.create({
    collection: 'question-sets',
    data: {
      name: 'Gender-Based Violence Workplace Policy Assessment',
      description: 'Questions to assess company policies and efforts in protecting workers from gender-based violence.',
      questions: [
        {
          questionId: 'q-company-size',
          text: 'How many employees does your company have?',
          type: 'multiple_choice',
          options: [
            { label: '1-50 employees', value: '1-50' },
            { label: '51-200 employees', value: '51-200' },
            { label: '201-500 employees', value: '201-500' },
            { label: '501-1000 employees', value: '501-1000' },
            { label: 'More than 1000 employees', value: '1000+' },
          ],
          required: true,
          category: 'profiling',
        },
        {
          questionId: 'q-role',
          text: 'What is your role in the company?',
          type: 'multiple_choice',
          options: [
            { label: 'HR / People Operations', value: 'hr' },
            { label: 'Management / Leadership', value: 'management' },
            { label: 'Legal / Compliance', value: 'legal' },
            { label: 'Employee / Staff', value: 'employee' },
            { label: 'Other', value: 'other' },
          ],
          required: true,
          category: 'profiling',
        },
        {
          questionId: 'q-has-policy',
          text: 'Does your company have a formal policy addressing gender-based violence or harassment in the workplace?',
          type: 'multiple_choice',
          options: [
            { label: 'Yes, we have a comprehensive policy', value: 'yes-comprehensive' },
            { label: 'Yes, but it\'s part of a general harassment policy', value: 'yes-general' },
            { label: 'No, but we are developing one', value: 'no-developing' },
            { label: 'No, we do not have any policy', value: 'no' },
            { label: 'I\'m not sure', value: 'unsure' },
          ],
          required: true,
          category: 'open_ended',
        },
        {
          questionId: 'q-policy-details',
          text: 'Can you describe what your company\'s gender-based violence policy covers? What protections does it provide?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
          dependsOnQuestion: 'q-has-policy',
          dependsOnAnswer: 'Yes, we have a comprehensive policy',
        },
        {
          questionId: 'q-no-policy-reason',
          text: 'What do you think are the main reasons your company doesn\'t have a gender-based violence policy yet?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
          dependsOnQuestion: 'q-has-policy',
          dependsOnAnswer: 'No, we do not have any policy',
        },
        {
          questionId: 'q-reporting-mechanism',
          text: 'Does your company have a formal mechanism for reporting incidents of gender-based violence or harassment?',
          type: 'multiple_choice',
          options: [
            { label: 'Yes, anonymous reporting system', value: 'yes-anonymous' },
            { label: 'Yes, report to HR or supervisor', value: 'yes-hr' },
            { label: 'Yes, external hotline or third party', value: 'yes-external' },
            { label: 'No formal mechanism', value: 'no' },
            { label: 'I\'m not aware of any', value: 'unaware' },
          ],
          required: true,
          category: 'open_ended',
        },
        {
          questionId: 'q-reporting-experience',
          text: 'Based on your knowledge or experience, how would you describe the effectiveness of your company\'s reporting mechanism?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
        },
        {
          questionId: 'q-training',
          text: 'Does your company provide training on recognizing and preventing gender-based violence in the workplace?',
          type: 'multiple_choice',
          options: [
            { label: 'Yes, mandatory for all employees', value: 'yes-mandatory' },
            { label: 'Yes, but optional', value: 'yes-optional' },
            { label: 'Only for managers or HR', value: 'managers-only' },
            { label: 'No training provided', value: 'no' },
          ],
          required: true,
          category: 'open_ended',
        },
        {
          questionId: 'q-training-frequency',
          text: 'How often is this training conducted?',
          type: 'multiple_choice',
          options: [
            { label: 'During onboarding only', value: 'onboarding' },
            { label: 'Annually', value: 'annually' },
            { label: 'Every few years', value: 'periodic' },
            { label: 'On-demand or when incidents occur', value: 'on-demand' },
          ],
          required: false,
          category: 'profiling',
          dependsOnQuestion: 'q-training',
          dependsOnAnswer: 'Yes, mandatory for all employees',
        },
        {
          questionId: 'q-support-services',
          text: 'What support services does your company offer to employees who have experienced gender-based violence?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
        },
        {
          questionId: 'q-policy-effectiveness',
          text: 'On a scale of 1-5, how effective do you think your company\'s current efforts are in protecting workers from gender-based violence?',
          type: 'likert',
          options: [
            { label: '1 - Not effective at all', value: '1' },
            { label: '2 - Slightly effective', value: '2' },
            { label: '3 - Moderately effective', value: '3' },
            { label: '4 - Very effective', value: '4' },
            { label: '5 - Extremely effective', value: '5' },
          ],
          required: true,
          category: 'scale',
        },
        {
          questionId: 'q-improvements',
          text: 'What improvements would you suggest for your company\'s approach to preventing and addressing gender-based violence in the workplace?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
        },
        {
          questionId: 'q-final-thoughts',
          text: 'Is there anything else you\'d like to share about your company\'s efforts or challenges in addressing gender-based violence?',
          type: 'long_text',
          required: false,
          category: 'open_ended',
        },
      ],
    },
  })

  console.log('✅ Created Question Set:', questionSet.name)

  // Create Survey
  const survey = await payload.create({
    collection: 'surveys',
    draft: false,
    data: {
      title: 'Workplace Gender-Based Violence Policy Assessment',
      slug: 'gbv-policy-assessment',
      description: 'Help us understand how companies are protecting their workers from gender-based violence. Your insights will contribute to research on workplace safety policies.',
      researchObjective: 'Understand the current state of corporate policies and practices for protecting employees from gender-based violence. We want to identify: 1) What policies exist, 2) How effective reporting mechanisms are, 3) What training is provided, 4) What support services are available, and 5) Areas for improvement. Probe for specific examples and personal experiences when appropriate.',
      status: 'published',
      questionSet: questionSet.id,
    },
  })

  console.log('✅ Created Survey:', survey.title)
  console.log('📎 Survey URL: /survey/' + survey.slug)

  console.log('\n🎉 Seeding complete!')
  process.exit(0)
}

seed().catch((err) => {
  console.error('❌ Seeding failed:', err)
  process.exit(1)
})
