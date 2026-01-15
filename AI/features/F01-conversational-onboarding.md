# F01: Category-Based Onboarding

> **Type:** Feature Requirement  
> **Status:** Draft (Revised)  
> **Priority:** High

## Summary

Use the existing `category: 'profiling'` question classification to handle onboarding dynamically. Admins configure which profiling questions to collect per survey—no hardcoded fields.

## Current State

- Questions have `category` field: `profiling`, `open_ended`, `scale`
- Profiling questions are meant to have no AI probing
- All questions currently flow through the same conversational logic
- No distinct "onboarding phase" in the chat flow

## Target State

```
Survey Question Set:
├── category: 'profiling' questions → Asked first, minimal AI response
│   ├── "What's your name?"
│   ├── "Your email address?"
│   └── "What's your role?"
└── category: 'open_ended' | 'scale' → Main interview with probing
```

- Profiling questions are processed first (sorted by `orderWeight`)
- AI uses quick acknowledgments, no follow-ups
- After all profiling complete, AI transitions to main questions
- Fully configurable per survey via CMS

## Acceptance Criteria

- [ ] Profiling questions asked before other categories
- [ ] AI does NOT probe profiling answers (existing behavior, verify)
- [ ] Smooth transition phrase when moving from profiling to main questions
- [ ] Progress bar counts profiling + survey questions together
- [ ] Works with any number of profiling questions (0 to N)

## Technical Approach

### Question Ordering Logic

```typescript
// Sort questions by category priority + orderWeight
function sortQuestions(questions: Question[]): Question[] {
  const categoryPriority = { profiling: 0, open_ended: 1, scale: 1 }
  
  return questions.sort((a, b) => {
    const catDiff = categoryPriority[a.category] - categoryPriority[b.category]
    if (catDiff !== 0) return catDiff
    return (a.orderWeight || 0) - (b.orderWeight || 0)
  })
}
```

### Transition Detection

```typescript
// Detect when transitioning from profiling to main questions
const justFinishedProfiling = 
  lastQuestion?.category === 'profiling' && 
  nextQuestion?.category !== 'profiling'

if (justFinishedProfiling) {
  addTransitionMessage("Perfect, let's dive into the main questions...")
}
```

### Files to Modify

| File | Change |
|------|--------|
| `src/app/api/chat/route.ts` | Sort questions by category, detect transition |
| `src/lib/chat/surveyEngine.ts` | Add transition phrase logic |

## What's NOT Needed

- ~~New `respondentName`, `respondentRole` fields on Sessions~~ (store in answeredQuestions like all others)
- ~~`onboardingPhase` state machine~~ (handled by category ordering)
- ~~Hardcoded demographic prompts~~ (configured in CMS)

## CMS Configuration Example

Admin creates profiling questions:

| Question Text | Type | Category | Required | Order |
|--------------|------|----------|----------|-------|
| What's your name? | short_text | profiling | true | 1 |
| Your email address? | short_text | profiling | true | 2 |
| What's your role? | short_text | profiling | false | 3 |
| Department? | multiple_choice | profiling | false | 4 |

Then survey questions:

| Question Text | Type | Category | Required | Order |
|--------------|------|----------|----------|-------|
| How often do you use...? | multiple_choice | scale | true | 1 |
| What challenges...? | long_text | open_ended | true | 2 |
