# Architecture Strategy

## Overview
This document defines the high-level architecture and technology stack for the AI-Assisted Interview Survey Web Application. The system is designed to be a modern, responsive web application that leverages Generative AI for conducting structured interviews.

## Technology Stack

### 1. Frontend: Next.js (App Router)
*   **Version:** Latest Stable (v14/15+)
*   **Reasoning:**
    *   Provides a robust framework for both static and dynamic content.
    *   **App Router** manages complex routing for the Multi-step Form Builder and the conversational Interview Interface.
    *   Built-in API routes simplify backend integration without needing a separate backend server instance for simple logical operations.
    *   Excellent performance and SEO capabilities.

### 2. Backend & CMS: PayloadCMS 3.0
*   **Version:** 3.0 (Beta/Stable)
*   **Reasoning:**
    *   **Headless CMS:** Perfect for managing Survey definitions (Forms), Questions, and storing Responses.
    *   **Admin UI:** responding to the "Form Builder" and "Answer Explorer" requirements out-of-the-box (or with minimal customization). We don't need to build a bespoke admin panel from scratch.
    *   **Extensibility:** Allows custom views and logic, which we can use for the specific "Form Builder" UI if the default collections UI isn't enough, and for the "Answer Explorer" dashboard.
    *   **TypeScript:** Native TypeScript support ensures type safety across the full stack.

### 3. Database: PostgreSQL (via Supabase)
*   **Reasoning:**
    *   **Relational Data:** Surveys, Questions, Respondents, and Answers are highly relational.
    *   **Vector Support (Future Proofing):** PostgreSQL (via pgvector) allows for vector embeddings if we need to do semantic search or advanced matching on answers in the future, even if not in MVP.
    *   **Reliability:** Industry standard reliability and data integrity.

### 4. AI Provider: Google Gemini 2.5 Flash
*   **Reasoning:**
    *   **Performance:** "Flash" models are optimized for high speed and low latency, which is critical for a "chat-like" conversational experience.
    *   **Cost:** Generally more cost-effective for high-volume text interactions compared to larger models.
    *   **Capabilities:** Sufficient reasoning capability to follow "Interviewer Guardrails" without over-interpreting.

### 5. Styling: Tailwind CSS
*   **Reasoning:**
    *   Rapid UI development.
    *   Consistent design system.
    *   Easy to implement responsive designs for mobile users.

## High-Level Data Flow

1.  **Admin** defines a Survey in **PayloadCMS** (stored in Postgres).
2.  **Respondent** visits the **Next.js** Interview Interface.
3.  **Next.js** fetches Survey config from **PayloadCMS**.
4.  User answers a question.
5.  **Next.js API Route** sends the answer + context to **Gemini 2.5 Flash**.
6.  **Gemini** evaluates the answer against the "Probing Rules":
    *   If vague: Generates a follow-up question.
    *   If clear: Generates a confirmation/transition.
7.  **Next.js** displays the AI response.
8.  Final answers are saved back to **Postgres** via **PayloadCMS** APIs.

## Key Technical Decisions

### 5.1 Streaming Responses
To make the chat feel alive, AI responses should stream to the client rather than waiting for full completion. Use Server-Sent Events (SSE) or streaming API routes in Next.js.

### 5.2 State Management
The Interview session state (current question, history, variables) needs to be resilient:
*   **Client-Side:** `LocalStorage` stores `sessionId` for resume capability after refresh.
*   **Server-Side:** Each answer is immediately persisted to PostgreSQL via PayloadCMS API.
*   **Abandonment Detection:** Backend cron job marks sessions as "Abandoned" if no activity for 30+ minutes.

### 5.3 Prompt Engineering
The core "AI Interviewer" logic resides in carefully versioned system prompts:
*   **Base Persona:** Neutral interviewer, no interpretation, no leading questions.
*   **Dynamic Context Injection:**
    *   Current question + question category (Profiling/Open-Ended/Scale)
    *   Research objective (to guide probing relevance)
    *   Conversation history (last 3 exchanges for context)
    *   Follow-up counter (enforce max 2 probes per question)

### 5.4 AI Behavior Rules by Question Category
As defined in PDR Section 5.3:
*   **Profiling (e.g., name, age, email):** AI does NOT probe unless data is clearly invalid (e.g., age = 120).
*   **Open-Ended:** AI may ask up to 2 follow-ups if answer is vague, short, or ambiguous.
*   **Scale/Likert:** AI probes ONLY if response is neutral/middle (e.g., "3 out of 5").

### 5.5 Token Limits
*   **User Input:** Max 2000 characters per answer (prevents abuse and controls AI costs).
*   **AI Response:** Max 500 tokens per message (keeps responses concise).

### 5.6 Quality Tagging Logic
Post-conversation analysis tags each session:
*   **High Effort:** Avg word count > 30 per answer across all open-ended questions.
*   **Medium Effort:** Avg word count 10-30.
*   **Low Effort:** Avg word count < 10 OR multiple "Skip" actions.
*   **Contradictions:** AI flags if a later answer contradicts an earlier one (simple keyword/theme comparison).

### 5.7 CSV Export Structure
Export format for Answer Explorer:
```
SessionId, RespondentEmail, QuestionId, QuestionText, OriginalAnswer, FollowUpCount, FinalAnswer, QualityTag, SubmittedAt
```
*   **OriginalAnswer:** First user response to the question.
*   **FinalAnswer:** Last user response after follow-ups.
*   **FollowUpCount:** Number of AI probes for that question.
