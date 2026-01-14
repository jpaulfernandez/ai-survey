# AI-Assisted Interview Survey Web App - Implementation Plan

> **Document Type:** Master Implementation Plan  
> **Version:** 1.0  
> **Status:** Draft for Review

## Overview

This document outlines the complete implementation plan for the AI-Assisted Interview Survey Web Application. The system enables researchers to create surveys that are conducted as AI-powered conversational interviews, collecting higher-quality qualitative and quantitative responses than traditional forms.

### Technology Stack
| Component | Technology |
|-----------|------------|
| Frontend | Next.js (App Router) |
| Backend & CMS | PayloadCMS 3.0 |
| Database | PostgreSQL (Supabase) |
| AI Provider | Google Gemini 2.5 Flash |
| Styling | Tailwind CSS |

### Current Project State

The project has an initial scaffold with:
- PayloadCMS collections: `Surveys`, `Questions`, `Users`, `Media`
- Next.js App Router structure with `(frontend)` and `(payload)` route groups
- Basic components directory

---

## Epic 1: Admin Form Builder

### Goal
Enable researchers to create, configure, and manage AI-assisted interview surveys without engineering support.

### Features

#### 1.1 Survey Management

| Task | Description | Priority |
|------|-------------|----------|
| Survey CRUD | Create, read, update, delete survey entities | HIGH |
| Research Objective | Add mandatory "Research Objective" field (hidden from respondents) | HIGH |
| Survey Status | Implement Draft → Published → Closed lifecycle | HIGH |
| Public Link Generation | Generate unique URL/slug for respondent access | HIGH |

**Acceptance Criteria:**
- [ ] CRUD operations for Survey entity via PayloadCMS Admin
- [ ] "Research Objective" field is mandatory before publishing
- [ ] Public link uses unique slug or ID

---

#### 1.2 Question Configuration

| Task | Description | Priority |
|------|-------------|----------|
| Question Types | Implement Short Text, Long Text, MCQ (single/multi), Likert Scale | HIGH |
| AI Category Tagging | Tag each question as Profiling, Open-Ended, or Scale | HIGH |
| Required/Optional Flag | Allow marking questions as required or skippable | HIGH |
| Question Ordering | Drag-and-drop reordering in builder UI | MEDIUM |

**Question Categories & AI Behavior:**

| Category | AI Behavior |
|----------|-------------|
| **Profiling** | No probing except for obvious invalid data (e.g., age = 120) |
| **Open-Ended** | Up to 2 follow-ups if answer is vague, short, or ambiguous |
| **Scale/Likert** | Probe only on neutral/middle responses (e.g., "3 out of 5") |

**Acceptance Criteria:**
- [ ] UI supports adding/reordering questions
- [ ] AI configuration metadata saved with each question
- [ ] Validation ensures question text is not empty

---

## Epic 2: Respondent Interview Interface

### Goal
Create a chat-based interview experience that maximizes completion rates and data quality while ensuring transparency about AI usage.

### Features

#### 2.1 Onboarding & Consent

| Task | Description | Priority |
|------|-------------|----------|
| Landing Page | Display survey title & research purpose | HIGH |
| AI Disclosure | Clearly inform user they're talking to an AI | HIGH |
| Consent Flow | Explicit "I Agree" / "Do Not Agree" before starting | HIGH |
| Privacy Notice | Display data collection and usage terms | HIGH |

**Acceptance Criteria:**
- [ ] Landing page loads via public link
- [ ] "Start" button disabled until consent given
- [ ] Clear disclaimer: "This interview is conducted by an AI..."
- [ ] Declining consent ends session gracefully

---

#### 2.2 Chat UI Experience

| Task | Description | Priority |
|------|-------------|----------|
| Chat Interface | WhatsApp/Messenger-style conversation layout | HIGH |
| AI Bubbles | Distinct styling for interviewer messages | HIGH |
| User Input | Text input area with send functionality | HIGH |
| Typing Indicator | Animated "..." while AI generates response | HIGH |
| Message History | Scrollable read-only history of conversation | HIGH |
| Skip Button | Show skip option for optional questions only | MEDIUM |
| Completion Screen | "Thank You" message at session end | HIGH |

**UI Design (from Design Guidelines):**

| Element | Style |
|---------|-------|
| Background | `#050505` (void-black) |
| AI Bubbles | `#121212` (charcoal-surface) |
| User Bubbles | `#FF9F1C` (electric-amber) |
| Input Area | Floating capsule with glassmorphism |

**Acceptance Criteria:**
- [ ] Auto-scroll to bottom on new message
- [ ] Input field disables while AI is "thinking"
- [ ] Mobile-responsive layout
- [ ] Questions paraphrased naturally by AI
- [ ] Skip button appears only for optional questions

---

#### 2.3 Session Management

| Task | Description | Priority |
|------|-------------|----------|
| Session Creation | Generate unique session ID on start | HIGH |
| Real-time Persistence | Save each answer immediately to server | HIGH |
| Session Resume | Reload chat history on page refresh | MEDIUM |
| Abandonment Detection | Mark sessions inactive >30 min as "Abandoned" | MEDIUM |
| Completion Lock | Disable input after survey completion | HIGH |

**Acceptance Criteria:**
- [ ] Session ID preserved via LocalStorage or URL
- [ ] Answers saved immediately upon submission
- [ ] Completed sessions are read-only
- [ ] Refreshing completed session starts fresh

---

## Epic 3: AI Interviewer Engine

### Goal
Implement the conversational AI logic that simulates a skilled, neutral human interviewer.

### Features

#### 3.1 Conversational Logic

| Task | Description | Priority |
|------|-------------|----------|
| System Prompt | Create base "Neutral Interviewer" persona prompt | HIGH |
| Question Paraphrasing | AI asks questions in natural voice | HIGH |
| Vague Answer Detection | Identify short/vague responses | HIGH |
| Probing Logic | Generate contextual follow-up questions | HIGH |
| Transition Logic | Graceful move to next question | HIGH |
| Follow-up Counter | Enforce max 2 probes per question | HIGH |

**Prompt Engineering Context:**
- Current question + category (Profiling/Open-Ended/Scale)
- Research objective (guides probing relevance)
- Conversation history (last 3 exchanges)
- Follow-up counter

**Acceptance Criteria:**
- [ ] System prompt enforces "Neutral Observer" persona
- [ ] Logic correctly identifies "Short/Vague" vs "Detailed" answers
- [ ] AI paraphrases questions naturally while preserving intent
- [ ] Max depth counter works (hard stop after 2 probes)

---

#### 3.2 Guardrails & Safety

| Task | Description | Priority |
|------|-------------|----------|
| Anti-Hallucination | Prevent AI from inventing facts | HIGH |
| Anti-Bias | Never imply a "correct" answer | HIGH |
| Off-Topic Handling | Steer back to survey if user derails | HIGH |
| Token Limits | Max 2000 chars input, 500 tokens output | HIGH |
| Response Streaming | Use SSE for real-time AI response display | HIGH |

**What AI MUST NEVER Do:**
- Interpret answers
- Suggest or imply "better" answers
- Introduce new concepts
- Reframe answers in a leading way
- Challenge or debate respondent

**Acceptance Criteria:**
- [ ] Token limit enforcement on input fields
- [ ] "Refusal" logic triggered for off-topic inputs
- [ ] Responses stream to client (not wait for full completion)

---

## Epic 4: Answer Explorer (Dashboard)

### Goal
Provide researchers with tools to view, analyze, and export interview data.

### Features

#### 4.1 Response Management

| Task | Description | Priority |
|------|-------------|----------|
| Response Dashboard | List all respondents with status/quality tags | HIGH |
| Session Detail View | Full chat transcript viewer | HIGH |
| Filtering | Filter by status (Complete/Abandoned) and quality | MEDIUM |
| Audit Trail | Show exact AI prompts and responses | MEDIUM |

**Acceptance Criteria:**
- [ ] Admin panel list view (PayloadCMS default or custom)
- [ ] Chat logs readable in linear format (User: ..., AI: ...)
- [ ] Status flags (Abandoned vs Completed) are accurate

---

#### 4.2 Analysis & Export

| Task | Description | Priority |
|------|-------------|----------|
| AI Summary | Generate 3-5 sentence summary per session | MEDIUM |
| Quality Tagging | Auto-tag as High/Medium/Low effort | HIGH |
| Contradiction Detection | Flag self-contradicting responses | LOW |
| CSV Export | Download all answers for external analysis | HIGH |

**Quality Tagging Logic:**

| Tag | Criteria |
|-----|----------|
| High Effort | Avg word count > 30 per open-ended answer |
| Medium Effort | Avg word count 10-30 |
| Low Effort | Avg word count < 10 OR multiple skips |

**CSV Export Format:**
```
SessionId, RespondentEmail, QuestionId, QuestionText, OriginalAnswer, FollowUpCount, FinalAnswer, QualityTag, SubmittedAt
```

**Acceptance Criteria:**
- [ ] Summary generation happens asynchronously after submission
- [ ] Quality heuristic is reliable
- [ ] CSV export respects data privacy

---

## Implementation Phases

### Phase 1: Core Data Model & Admin Foundation
1. Refine PayloadCMS collections (Surveys, Questions, Responses, Sessions)
2. Implement survey CRUD with research objective field
3. Build question configuration UI with AI category tagging
4. Implement public link generation

### Phase 2: Respondent Interface
1. Create onboarding/consent flow
2. Build chat UI components (bubbles, input, typing indicator)
3. Implement session management and persistence
4. Add completion flow

### Phase 3: AI Integration
1. Create Gemini API integration with streaming
2. Develop system prompts for interviewer persona
3. Implement probing logic by question category
4. Add guardrails and safety measures

### Phase 4: Analysis & Polish
1. Build response dashboard in admin
2. Implement quality tagging logic
3. Add AI summary generation
4. Create CSV export functionality
5. Mobile responsiveness and polish

---

## Out of Scope (MVP Explicitly Excludes)

- AI preview/simulator during form creation
- Complex skip logic/branching
- External integrations (Notion, Slack, CRMs)
- Advanced analytics dashboards
- Audio/video responses
- Multilingual support
- AI-led insight generation or recommendations
- GDPR/SOC2 compliance features

---

## Verification Plan

### Automated Tests

| Test Type | Command | Coverage |
|-----------|---------|----------|
| Unit Tests | `pnpm test` (Vitest) | Component logic, utilities |
| Integration Tests | `pnpm test:integration` | API routes, database operations |
| E2E Tests | `npx playwright test` | Full user flows |

### Manual Verification Checklist

**Epic 1 - Form Builder:**
- [ ] Create a new survey with title, description, and research objective
- [ ] Add questions of each type (Short Text, Long Text, MCQ, Likert)
- [ ] Configure AI behavior per question (Profiling, Open-Ended, Scale)
- [ ] Publish survey and verify public link works

**Epic 2 - Respondent Interface:**
- [ ] Access survey via public link
- [ ] Complete consent flow
- [ ] Answer questions and observe AI follow-ups
- [ ] Test skip functionality on optional questions
- [ ] Verify session persistence on page refresh
- [ ] Complete interview and see thank you screen

**Epic 3 - AI Interviewer:**
- [ ] Verify AI asks natural follow-up questions
- [ ] Test probing stops after 2 follow-ups
- [ ] Attempt to derail conversation (off-topic)
- [ ] Verify AI maintains neutral tone

**Epic 4 - Answer Explorer:**
- [ ] View all responses in admin dashboard
- [ ] Read full chat transcript
- [ ] Filter by status and quality
- [ ] Export responses to CSV

---

## Next Steps

1. Review and approve this implementation plan
2. Begin Phase 1: Core Data Model & Admin Foundation
3. Set up CI/CD for automated testing
