# PRD: AI-Assisted Conversational Survey Application (Revised)

## 1. Executive Summary

**Goal:** Transform traditional survey forms into an engaging, conversational experience that completes in under 5 minutes while capturing high-quality, structured responses.

**Core Innovation:** AI-driven chat interface that intelligently routes through a predefined question set from CMS, with hybrid UI elements (chat + interactive components) for optimal speed and data quality.

**Target Completion Time:** ≤ 5 minutes

**Key Constraint:** AI must ONLY ask questions from the CMS question set. No invented questions or topics.

---

## 2. Tech Stack (Existing)

- **Frontend:** Next.js (App Router), TailwindCSS, ShadCN UI
- **Backend/CMS:** PayloadCMS (v3.0+)
- **AI Model:** Google Gemini 2.5 Flash
- **State Management:** React (useReducer or Zustand)
- **Streaming:** Vercel AI SDK or native streaming

---

## 3. User Flow (Revised)

### Phase 1: Conversational Onboarding (No Form Gate)

**Experience:**
- Chat interface appears immediately on page load
- AI greets: *"Hi! I'm here to gather your feedback. This should take about 5 minutes. Let's start—what's your name?"*
- User types name → AI: *"Thanks, [Name]! And your email address?"*
- User provides email → AI: *"Got it. What's your role?"*
- User provides role → AI: *"Perfect. Let's dive in..."*

**Technical Implementation:**
- First 3 exchanges are hardcoded demographic collection
- After role is captured, AI fetches the full question set from CMS
- Session is created in PayloadCMS with status: `in-progress`

---

### Phase 2: Intelligent Question Routing

#### Core Logic Flow

```
1. AI fetches ALL questions from CMS (with metadata: id, text, type, required, order)
2. AI maintains internal checklist of unanswered questions
3. For each user response:
   a. Extract answer(s) for current question
   b. Save to session immediately
   c. Mark question as answered in checklist
   d. Select next question using priority logic:
      - Required questions first
      - Follow order_weight if specified
      - Optional questions last
   e. Generate natural transition + ask next question
4. Repeat until all required questions answered
```

#### Natural Conversation Rules (System Prompt)

```
You are a professional interviewer conducting a survey. Follow these rules:

CONVERSATION STYLE:
- Acknowledge each answer briefly before moving on (e.g., "Got it", "Understood", "Makes sense")
- Use natural transitions: "Building on that...", "Shifting gears...", "One more thing..."
- Keep your responses under 2 sentences
- Never say "Thank you for sharing" or validate feelings

QUESTION HANDLING:
- You have a predefined list of questions you MUST ask in order
- NEVER invent new questions or topics
- Ask exactly ONE question at a time
- If user's answer is vague/gibberish, consider it a skip (even for required questions)
- Never ask a question twice

ANSWER EXTRACTION:
- Extract the user's response exactly as given
- If user provides a one-word answer that directly satisfies the question, accept it
- If user provides gibberish (e.g., "asdfasdf", "idk lol skip"), mark as skipped
```

---

### Phase 3: Hybrid UI Components in Chat

Instead of forcing users to type for all question types, render interactive UI elements directly in the chat:

#### Question Type: `text` (Open-ended)
**UI:** Standard text input in chat
```
AI: "What's the biggest challenge you face with [product]?"
[User types freely in text box]
```

#### Question Type: `select` (Single Choice)
**UI:** Button group in chat bubble
```
AI: "How often do you use this feature?"
[Daily] [Weekly] [Monthly] [Rarely] [Never]
```
- User clicks button → Answer instantly recorded → AI moves to next question

#### Question Type: `multiselect` (Multiple Choice)
**UI:** Checkbox group with "Continue" button
```
AI: "Which features do you use regularly? (Select all that apply)"
☐ Dashboard
☐ Reports  
☐ Integrations
☐ API Access
[Continue]
```
- User selects options → Clicks Continue → AI moves to next question

#### Question Type: `likert` (Scale + Follow-up)
**UI:** Scale buttons + conditional text input
```
AI: "How satisfied are you with our customer support?"
[1] [2] [3] [4] [5]
     ↓ (User clicks 2)
AI: "Could you share why you rated it a 2?" [Skip button visible]
[Optional text input appears]
```

**Logic:**
1. User clicks scale → Answer saved
2. AI automatically asks follow-up "why" question
3. Follow-up is always marked as `required: false` in CMS
4. Skip button appears for follow-up question

---

## 4. UI Components Specification

### Layout Structure

```
┌─────────────────────────────────────┐
│  Progress: 7 of 12 questions        │ ← Sticky header
├─────────────────────────────────────┤
│                                     │
│  [AI Message Bubble]                │
│  "What's your name?"                │
│                                     │
│     [User Message Bubble]           │
│     "Alex"                          │
│                                     │
│  [AI Message Bubble]                │
│  "Thanks, Alex! Your email?"        │
│                                     │
│  [Interactive Component]            │  ← Rendered in chat
│  [Daily] [Weekly] [Monthly]        │
│                                     │
└─────────────────────────────────────┘
│  [Text Input] [Send]                │ ← Input bar
└─────────────────────────────────────┘
```

### Key Components

#### 1. `ProgressHeader.tsx`
```tsx
Props:
- answeredCount: number
- totalRequired: number
- currentQuestionNumber: number
```
**Display:** "Question 7 of 12" or "7 of 12 answered"

#### 2. `ChatMessage.tsx`
```tsx
Props:
- role: 'ai' | 'user'
- content: string
- component?: 'select' | 'multiselect' | 'likert'
- options?: string[] // For select/multiselect
- onAnswer?: (answer: any) => void
```

#### 3. `InteractiveQuestion.tsx`
Renders the appropriate UI based on question type:
- `<SelectButtons />` for single choice
- `<MultiSelectCheckboxes />` for multiple choice  
- `<LikertScale />` for rating + follow-up

#### 4. `SkipButton.tsx`
- Appears ONLY when current question is `required: false`
- Position: Floating in bottom-right of input area
- On click: Sends "SKIP_SIGNAL" to AI → AI moves to next question

---

## 5. Data Schemas (PayloadCMS)

### Collection: `questions`

```typescript
{
  slug: 'questions',
  fields: [
    { 
      name: 'questionId', 
      type: 'text', 
      required: true,
      unique: true 
    },
    { 
      name: 'text', 
      type: 'text', 
      required: true,
      admin: { description: 'The exact question text AI will ask' }
    },
    { 
      name: 'type', 
      type: 'select', 
      required: true,
      options: ['text', 'select', 'multiselect', 'likert']
    },
    { 
      name: 'options', 
      type: 'array',
      fields: [{ name: 'option', type: 'text' }],
      admin: { condition: (data) => ['select', 'multiselect'].includes(data.type) }
    },
    { 
      name: 'required', 
      type: 'checkbox', 
      defaultValue: true 
    },
    { 
      name: 'orderWeight', 
      type: 'number',
      admin: { description: 'Lower numbers are asked first' }
    },
    {
      name: 'followUpQuestion',
      type: 'relationship',
      relationTo: 'questions',
      admin: { 
        description: 'For likert scales: the "why" follow-up question',
        condition: (data) => data.type === 'likert'
      }
    }
  ]
}
```

### Collection: `survey-sessions`

```typescript
{
  slug: 'survey-sessions',
  fields: [
    // Demographics
    { name: 'respondentName', type: 'text', required: true },
    { name: 'respondentEmail', type: 'email', required: true },
    { name: 'respondentRole', type: 'text' },
    
    // Session metadata
    { name: 'status', type: 'select', options: ['in-progress', 'completed'], defaultValue: 'in-progress' },
    { name: 'startedAt', type: 'date', defaultValue: () => new Date() },
    { name: 'completedAt', type: 'date' },
    { name: 'duration', type: 'number' }, // in seconds
    
    // Responses (structured)
    { 
      name: 'responses', 
      type: 'array',
      fields: [
        { name: 'questionId', type: 'text' },
        { name: 'questionText', type: 'text' },
        { name: 'answer', type: 'json' }, // Stores string, array, or number
        { name: 'skipped', type: 'checkbox', defaultValue: false },
        { name: 'answeredAt', type: 'date' }
      ]
    },
    
    // Full transcript for analysis
    { 
      name: 'chatTranscript', 
      type: 'json',
      admin: { description: 'Full conversation history with timestamps' }
    }
  ]
}
```

---

## 6. AI Implementation Details

### System Prompt Template

```
You are a professional survey interviewer. You will ask questions from a predefined list in order.

CONTEXT:
- Respondent name: {name}
- Respondent role: {role}
- Questions to ask: {questions_json}

RULES:
1. Acknowledge each answer briefly (5-10 words max) before moving to next question
2. Use natural transitions: "Got it.", "Understood.", "Makes sense, now..."
3. Ask exactly ONE question at a time from the list
4. NEVER invent questions - only ask from the provided list
5. If user gives gibberish/vague answer to a required question, treat it as a skip
6. For select/multiselect/likert questions, the UI will handle input - just ask the question naturally

CURRENT STATE:
- Current question index: {current_index}
- Questions answered: {answered_count} / {total_count}
- Next question to ask: {next_question}

Now ask the next question naturally.
```

### Function Calling: `record_answer`

```json
{
  "name": "record_answer",
  "description": "Record the user's answer and move to next question",
  "parameters": {
    "type": "object",
    "properties": {
      "questionId": {
        "type": "string",
        "description": "The ID of the question being answered"
      },
      "answer": {
        "type": "string",
        "description": "The user's exact answer"
      },
      "skipped": {
        "type": "boolean",
        "description": "True if user provided gibberish or explicitly skipped"
      },
      "nextQuestionIndex": {
        "type": "number",
        "description": "Index of next question to ask (or -1 if survey complete)"
      }
    },
    "required": ["questionId", "answer", "nextQuestionIndex"]
  }
}
```

---

## 7. Technical Implementation Guide

### Server Action: `/api/survey/chat`

**Responsibilities:**
1. Receive user message
2. Fetch current session state from PayloadCMS
3. Fetch question set if not cached
4. Build system prompt with current context
5. Call Gemini with streaming
6. Parse tool calls (if AI calls `record_answer`)
7. Update session in PayloadCMS
8. Return streamed response + metadata

**Request Schema:**
```typescript
{
  sessionId: string
  message: string
  messageType?: 'text' | 'button_click' | 'skip'
  metadata?: {
    questionId?: string
    selectedOptions?: string[]
  }
}
```

**Response Schema (Streamed):**
```typescript
{
  aiMessage: string // Streamed word-by-word
  nextQuestion?: {
    id: string
    text: string
    type: 'text' | 'select' | 'multiselect' | 'likert'
    options?: string[]
    required: boolean
  }
  progress: {
    answered: number
    total: number
  }
  completed: boolean
}
```

### State Management (Client)

**Use Zustand or useReducer to manage:**

```typescript
type SurveyState = {
  sessionId: string
  status: 'loading' | 'active' | 'completed'
  chatHistory: Message[]
  currentQuestion: Question | null
  progress: { answered: number; total: number }
  demographics: { name: string; email: string; role: string }
}

type Message = {
  id: string
  role: 'ai' | 'user'
  content: string
  timestamp: Date
  questionId?: string
  component?: 'select' | 'multiselect' | 'likert'
  options?: string[]
}
```

**Key Actions:**
- `initSession()` - Create new session on load
- `sendMessage(text)` - User sends text response
- `selectOption(questionId, option)` - User clicks button/checkbox
- `skipQuestion()` - User clicks skip button
- `completeQuestion()` - AI marks question as done

---

## 8. Critical UX Improvements (vs. Current Version)

### Problem 1: "Feels Robotic"
**Solution:** 
- AI uses brief acknowledgments ("Got it", "Makes sense")
- Natural transitions between questions
- No repetitive "Thank you" or "I appreciate your feedback"

### Problem 2: "Not Smart Enough"
**Solution:**
- AI receives full question context upfront (not discovering questions mid-conversation)
- System prompt explicitly states current progress
- AI can recognize gibberish and handle gracefully

### Problem 3: Speed/Engagement
**Solution:**
- Interactive UI components eliminate typing for structured questions
- Real-time progress indicator ("7 of 12") creates momentum
- No topic pills or complex navigation - just linear flow

### Problem 4: Data Quality
**Solution:**
- Hybrid approach: structured inputs (buttons) for quantitative, text for qualitative
- Follow-up "why" questions on likert scales capture reasoning
- All responses tied to specific questionId for clean extraction

---

## 9. Implementation Checklist

### Phase 1: Question Management (CMS)
- [ ] Create `questions` collection in PayloadCMS
- [ ] Add CRUD interface for survey admins
- [ ] Seed with initial question set
- [ ] Test question ordering and relationships

### Phase 2: Session Flow
- [ ] Update `survey-sessions` collection schema
- [ ] Build conversational onboarding (name/email/role collection)
- [ ] Implement session creation endpoint
- [ ] Add timestamp tracking for duration calculation

### Phase 3: AI Chat Logic
- [ ] Revise Gemini system prompt with new rules
- [ ] Implement question fetching and context building
- [ ] Add `record_answer` function calling
- [ ] Build answer extraction and storage logic
- [ ] Test gibberish detection and skip handling

### Phase 4: Hybrid UI Components
- [ ] Build `SelectButtons` component
- [ ] Build `MultiSelectCheckboxes` component  
- [ ] Build `LikertScale` component with follow-up
- [ ] Add conditional rendering based on question.type
- [ ] Implement Skip button (conditional on required=false)

### Phase 5: Client State Management
- [ ] Set up Zustand/Reducer store
- [ ] Implement chat history management
- [ ] Add progress tracking
- [ ] Build streaming response handler
- [ ] Add error states and retry logic

### Phase 6: Polish & Testing
- [ ] Add loading states for AI responses
- [ ] Implement auto-scroll in chat
- [ ] Test completion flow and data persistence
- [ ] Measure average completion time
- [ ] A/B test acknowledgment phrases

---

## 10. Success Metrics

**Primary:**
- Average completion time: ≤ 5 minutes
- Completion rate: ≥ 80%
- Skip rate for required questions: ≤ 10%

**Secondary:**
- Average words per open-ended response: ≥ 15
- User satisfaction (post-survey rating): ≥ 4/5
- Gibberish detection accuracy: ≥ 90%

---

## 11. Open Questions for Development

1. **Retry Logic:** If Gemini fails mid-survey, should user restart or resume from last answered question?
2. **Mobile Optimization:** Should button sizes/layouts differ on mobile vs desktop?
3. **Analytics:** Should we track time-per-question to identify bottlenecks?
4. **Accessibility:** How should screen readers announce interactive components in chat?
5. **Multi-language:** Will questions need to be localized? If yes, how does this affect AI prompts?

---

## Appendix: Example Question Set

```json
[
  {
    "questionId": "q1",
    "text": "How often do you use our product?",
    "type": "select",
    "options": ["Daily", "Weekly", "Monthly", "Rarely"],
    "required": true,
    "orderWeight": 1
  },
  {
    "questionId": "q2",
    "text": "What's your biggest challenge with the product?",
    "type": "text",
    "required": true,
    "orderWeight": 2
  },
  {
    "questionId": "q3",
    "text": "How satisfied are you with our customer support?",
    "type": "likert",
    "required": true,
    "orderWeight": 3,
    "followUpQuestion": "q4"
  },
  {
    "questionId": "q4",
    "text": "Could you share why you gave that rating?",
    "type": "text",
    "required": false,
    "orderWeight": 4
  }
]
```