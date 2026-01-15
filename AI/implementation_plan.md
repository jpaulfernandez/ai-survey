# Master Implementation Plan: Revised PDR UX Improvements

> **Status:** Draft for Review  
> **Created:** 2026-01-15  
> **Reference:** [revised_PDR.md](file:///Users/polaris/projects/ai-survey/AI/revised_PDR.md)

## Goal

Implement UX improvements from the revised PDR to create an engaging, conversational survey experience that completes in under 5 minutes with high-quality structured responses.

---

## User Review Required

> [!IMPORTANT]
> **Key Decisions Needed:**
> 1. Should conversational onboarding (F01) replace consent entirely, or should we keep a brief consent acknowledgment in the chat flow?
> 2. For hybrid UI components (F02), should we support all question types in v1, or start with just `multiple_choice` and `likert`?
> 3. The PDR suggests `react/useReducer or Zustand` for state - current implementation uses direct `useState`. Is a state management refactor desired for v1?

---

## Architecture Assessment

### What Exists (No Changes Needed) ✅

| Component | Status | Notes |
|-----------|--------|-------|
| Question types | ✅ Sufficient | `multiple_choice`, `multi_select`, `likert` already defined |
| Sessions collection | ✅ Good | Has `followUpCount`, `probeHistory`, `answeredQuestions` |
| Chat API structure | ✅ Solid | Posture-aware architecture with evaluators |
| Design tokens | ✅ Complete | Comprehensive token system in `design-tokens.css` |

### What the PDR Suggests vs. Reality

| PDR Suggestion | Our Approach |
|----------------|--------------|
| New `questions` collection | **Skip** - `QuestionSets.questions` array already works |
| New `survey-sessions` with different schema | **Skip** - `Sessions` collection has equivalent fields |
| Zustand state management | **Defer** - `useState` is sufficient for v1 |
| Streaming responses | **Defer** - Current non-streaming works, optimize later |

---

## Implementation Phases

### Phase 1: Core Chat Enhancements

Focus on the most impactful UX improvements that enhance the active interview experience.

#### F02: Hybrid UI Components

| File | Change | Description |
|------|--------|-------------|
| [NEW] `src/components/ui/InteractiveQuestion/SelectButtons.tsx` | Create | Button group for single-choice |
| [NEW] `src/components/ui/InteractiveQuestion/MultiSelectCheckboxes.tsx` | Create | Checkbox group with Continue |
| [NEW] `src/components/ui/InteractiveQuestion/LikertScale.tsx` | Create | 1-5 scale with follow-up trigger |
| [NEW] `src/components/ui/InteractiveQuestion/index.tsx` | Create | Wrapper that selects component by type |
| [MODIFY] `src/app/(frontend)/survey/[slug]/chat/ChatInterface.tsx` | Modify | Integrate interactive components |
| [MODIFY] `src/app/api/chat/route.ts` | Modify | Handle `messageType: button_click` |

#### F03: Progress Header Enhancement

| File | Change | Description |
|------|--------|-------------|
| [MODIFY] `src/app/(frontend)/survey/[slug]/chat/ChatInterface.tsx` | Modify | Show "Question X of Y" |
| [MODIFY] `src/app/api/chat/route.ts` | Modify | Return `progress.current` and `progress.total` |

#### F04: Skip Button

| File | Change | Description |
|------|--------|-------------|
| [MODIFY] `src/app/(frontend)/survey/[slug]/chat/ChatInterface.tsx` | Modify | Add conditional skip button |
| [MODIFY] `src/app/api/chat/route.ts` | Modify | Handle skip signal, return `nextQuestion.required` |

---

### Phase 2: Onboarding Flow

#### F01: Category-Based Onboarding

Leverage existing `category: 'profiling'` field—no new collections or hardcoded fields needed.

| File | Change | Description |
|------|--------|-------------|
| [MODIFY] `src/app/api/chat/route.ts` | Modify | Sort questions by category (profiling first), detect transition |
| [MODIFY] `src/lib/chat/surveyEngine.ts` | Modify | Add transition phrase when moving from profiling to main questions |

---

### Phase 3: AI Polish

#### F05: AI Prompt Refinement

| File | Change | Description |
|------|--------|-------------|
| [MODIFY] `src/lib/chat/surveyEngine.ts` | Modify | Update system prompt template |
| [MODIFY] `src/lib/chat/responseTemplates.ts` | Modify | Add acknowledgment randomization |

---

## Proposed Changes Detail

### New Components: InteractiveQuestion

```
src/components/ui/InteractiveQuestion/
├── index.tsx              # Main wrapper
├── SelectButtons.tsx      # Single-choice buttons
├── MultiSelectCheckboxes.tsx  # Multi-select with Continue
├── LikertScale.tsx        # Number scale
└── InteractiveQuestion.css # Component styles
```

### API Response Schema Updates

```typescript
// Current
{ message, currentQuestionId, answeredQuestions, isComplete }

// New
{
  message: string
  currentQuestionId: string | null
  answeredQuestions: AnsweredQuestion[]
  isComplete: boolean
  // NEW FIELDS:
  nextQuestion?: {
    id: string
    text: string
    type: 'short_text' | 'long_text' | 'multiple_choice' | 'multi_select' | 'likert'
    options?: { label: string; value: string }[]
    required: boolean
  }
  progress: {
    current: number  // Current question number (1-indexed)
    total: number    // Total required questions
    answered: number // Completed count
  }
}
```

---

## Verification Plan

### Unit Tests

Existing test files found:
- `src/lib/chat/answerEvaluator.test.ts`
- `src/lib/chat/probeTemplates.test.ts`

New tests to add:

| Test File | Coverage |
|-----------|----------|
| `src/components/ui/InteractiveQuestion/SelectButtons.test.tsx` | Button clicks trigger onSelect |
| `src/components/ui/InteractiveQuestion/MultiSelectCheckboxes.test.tsx` | Multiple selection + submit |

**Run command:**
```bash
pnpm test
```

### Integration Tests

Existing:
- Playwright tests in `tests/` directory

**Run command:**
```bash
pnpm test:e2e
```

### Manual Verification

After implementation, complete these steps:

1. **Start dev server:** `pnpm dev`
2. **Navigate to a survey:** `http://localhost:3000/survey/{slug}`
3. **Test each feature:**

| Feature | Test Steps | Expected Result |
|---------|------------|-----------------|
| F02 Hybrid UI | Add a `multiple_choice` question to survey, observe chat | Buttons appear, click records answer |
| F03 Progress | Start survey with 5+ questions | Header shows "Question 1 of 5" |
| F04 Skip | Mark a question as `required: false` | Skip button appears, clicking advances |
| F05 AI Prompt | Complete full survey | AI uses brief acknowledgments, no "Thank you for sharing" |

---

## Estimated Effort

| Phase | Features | Complexity | Est. Time |
|-------|----------|------------|-----------|
| 1 | F02, F03, F04 | Medium | 4-6 hours |
| 2 | F01 | Medium | 2-3 hours |
| 3 | F05 | Low | 1-2 hours |

**Total:** ~7-11 hours

---

## Feature Requirement Documents

- [F01: Conversational Onboarding](file:///Users/polaris/projects/ai-survey/AI/features/F01-conversational-onboarding.md)
- [F02: Hybrid UI Components](file:///Users/polaris/projects/ai-survey/AI/features/F02-hybrid-ui-components.md)
- [F03: Progress Header](file:///Users/polaris/projects/ai-survey/AI/features/F03-progress-header.md)
- [F04: Skip Button](file:///Users/polaris/projects/ai-survey/AI/features/F04-skip-button.md)
- [F05: AI Prompt Refinement](file:///Users/polaris/projects/ai-survey/AI/features/F05-ai-prompt-refinement.md)
