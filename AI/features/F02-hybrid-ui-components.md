# F02: Hybrid UI Components in Chat

> **Type:** Feature Requirement  
> **Status:** Draft  
> **Priority:** High

## Summary

Replace text-only input with interactive UI components rendered directly in chat bubbles for structured question types. Users click buttons/checkboxes instead of typing for select/multiselect/likert questions.

## Current State

- All answers collected via text input
- No interactive components in chat messages
- Question types exist: `short_text`, `long_text`, `multiple_choice`, `multi_select`, `likert`
- Options stored in question definitions but not rendered as buttons

## Target State

### Question Type: `multiple_choice` (Single Select)
```
AI: "How often do you use this feature?"
[Daily] [Weekly] [Monthly] [Rarely] [Never]
```
- User clicks button → Answer instantly recorded → AI moves to next question

### Question Type: `multi_select` (Multiple Choice)
```
AI: "Which features do you use regularly? (Select all that apply)"
☐ Dashboard
☐ Reports
☐ Integrations
☐ API Access
[Continue]
```
- User selects options → Clicks Continue → AI moves to next question

### Question Type: `likert` (Scale + Follow-up)
```
AI: "How satisfied are you with our customer support?"
[1] [2] [3] [4] [5]
     ↓ (User clicks 2)
AI: "Could you share why you rated it a 2?" [Skip button visible]
```

## Acceptance Criteria

- [ ] `SelectButtons` component for single-choice questions
- [ ] `MultiSelectCheckboxes` component for multi-select questions
- [ ] `LikertScale` component for scale questions with optional follow-up
- [ ] Components render in chat bubble based on question type
- [ ] Button clicks send answer to API without user typing
- [ ] After click, buttons become disabled/selected state
- [ ] Text questions still use regular text input

## Technical Approach

### New Components

```typescript
// src/components/ui/InteractiveQuestion/SelectButtons.tsx
interface SelectButtonsProps {
  options: { label: string; value: string }[]
  onSelect: (value: string) => void
  disabled?: boolean
  selectedValue?: string
}

// src/components/ui/InteractiveQuestion/MultiSelectCheckboxes.tsx
interface MultiSelectCheckboxesProps {
  options: { label: string; value: string }[]
  onSubmit: (values: string[]) => void
  disabled?: boolean
}

// src/components/ui/InteractiveQuestion/LikertScale.tsx
interface LikertScaleProps {
  options: { label: string; value: string }[]
  onSelect: (value: string) => void
  disabled?: boolean
  selectedValue?: string
}
```

### ChatInterface.tsx Changes
- Extend `Message` interface to include question metadata
- Render `InteractiveQuestion` component when message has question type
- Handle `onAnswer` callback to send to API

### API route.ts Changes
- Accept `messageType: 'text' | 'button_click'` 
- Accept `selectedOptions: string[]` for direct answer capture
- Skip AI evaluation for button clicks (answer is explicit)

## Component Styling

- Match existing design tokens from `design-tokens.css`
- Buttons: pill-shaped, hover states, selected state with checkmark
- Checkboxes: custom checkbox styling matching overall aesthetic
- Likert: numbered scale 1-5 with labels on ends

## Data Flow

```
User clicks [Daily] button
    ↓
ChatInterface calls API with:
  { sessionId, messageType: 'button_click', selectedOption: 'daily', questionId: 'q1' }
    ↓
API saves answer directly (no AI evaluation needed)
    ↓
API returns next question with type/options
    ↓
ChatInterface renders appropriate component
```
