# F04: Skip Button for Optional Questions

> **Type:** Feature Requirement  
> **Status:** Draft  
> **Priority:** Medium

## Summary

Add a floating "Skip" button that appears only when the current question is optional (`required: false`). Clicking skip advances to the next question without requiring any input.

## Current State

- All questions require an answer (or gibberish detection)
- No explicit skip mechanism for users
- Question `required` field exists but not surfaced to UI

## Target State

```
AI: "Could you share why you gave that rating?" 

[Text input area]                      [Skip →]
```

- Skip button appears only for optional questions
- Click sends `SKIP_SIGNAL` to API
- AI acknowledges and moves to next question

## Acceptance Criteria

- [ ] Skip button renders only when `currentQuestion.required === false`
- [ ] Button positioned floating in bottom-right of input area
- [ ] Clicking skip sends skip signal to API
- [ ] Answer recorded as `skipped: true` with `skippedReason: 'user'`
- [ ] AI responds with brief acknowledgment: "No problem, moving on..."
- [ ] Progress updates correctly

## Technical Approach

### ChatInterface.tsx Changes

```tsx
// State addition
const [currentQuestionRequired, setCurrentQuestionRequired] = useState(true)

// In input area
{!currentQuestionRequired && (
  <button 
    className="skip-button"
    onClick={handleSkip}
  >
    Skip →
  </button>
)}
```

### API route.ts Changes

Handle skip signal:
```typescript
if (message === 'SKIP_SIGNAL' || messageType === 'skip') {
  // Record as skipped
  answeredQuestions.push({
    questionId: currentQuestion.questionId,
    questionText: currentQuestion.text,
    answer: '',
    skipped: true,
    skippedReason: 'user'
  })
  
  // Move to next question without AI
  return NextResponse.json({
    message: "No problem, let's move on.",
    currentQuestionId: nextQuestion.questionId,
    nextQuestion: { ...nextQuestion, required: nextQuestion.required },
    // ...
  })
}
```

### Response Schema Addition

```typescript
// Include in API response
nextQuestion: {
  id: string
  text: string
  type: string
  options?: Option[]
  required: boolean  // NEW - so frontend knows to show skip
}
```

## Styling

```css
.skip-button {
  position: absolute;
  right: var(--space-4);
  bottom: var(--space-2);
  padding: var(--space-2) var(--space-4);
  background: var(--gray-100);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-full);
  font-size: var(--text-sm);
  color: var(--text-secondary);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.skip-button:hover {
  background: var(--gray-200);
  color: var(--text-primary);
}
```
