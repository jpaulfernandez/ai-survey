# F03: Enhanced Progress Header

> **Type:** Feature Requirement  
> **Status:** Draft  
> **Priority:** Medium

## Summary

Improve the progress indicator to show question count (e.g., "Question 7 of 12") alongside the percentage bar for clearer progress communication.

## Current State

- Progress bar shows percentage only: "Session Progress [===] 75%"
- No question count displayed
- Calculated from `answeredCount / totalQuestions`

## Target State

```
┌─────────────────────────────────────┐
│  Question 7 of 12        [====] 58% │
└─────────────────────────────────────┘
```

## Acceptance Criteria

- [ ] Display "Question X of Y" format
- [ ] X = current question number (not answered count)
- [ ] Y = total required questions
- [ ] Progress bar remains for visual feedback
- [ ] Optionally show percentage on hover or as secondary text

## Technical Approach

### ChatInterface.tsx Changes

Currently:
```tsx
const answeredCount = surveyState.answeredQuestions.filter(q => !q.skipped).length
```

Add:
```tsx
// Props from API response
currentQuestionNumber: number  // Position in flow, not index
totalRequiredQuestions: number

// Display
<span>Question {currentQuestionNumber} of {totalRequiredQuestions}</span>
```

### API Response Addition

```typescript
// Add to API response
progress: {
  current: number      // Current question position (1-indexed)
  total: number        // Total required questions
  answered: number     // Already answered count
  percentage: number   // For progress bar
}
```

## UX Notes

- Count only required questions in total
- Current question = answered + 1 (unless at completion)
- On completion, show "Complete" instead of question count
