AI-Assisted Survey Chat
System Specification (v1.0)
1. Purpose & Goals
1.1 Objective

Build a chat-based survey system that feels like a qualitative interview while producing:

Structured quantitative answers

Higher-quality qualitative responses

The system uses AI selectively to probe shallow, unclear, or incomplete answers without leading the respondent.

1.2 Design Principles

AI assists the interview, it does not run it

Deterministic logic first, AI second

Rate-limit safe by design

Mobile and desktop friendly

Graceful degradation if AI fails

2. User Roles
2.1 Survey Creator

Creates question sets

Defines question intent and probing rules

Reviews responses via Answer Explorer

2.2 Respondent

Experiences the survey as a chat

Answers one question at a time

May receive neutral probes for clarification

3. High-Level Architecture
[ Chat UI ]
     |
[ API Gateway ]
     |
[ Survey Engine ]
     |
[ Rule-Based Evaluator ]
     |
[ AI Classification Layer ]
     |
[ Probe Selector ]
     |
[ Chat Response Generator ]

4. Core Components
4.1 Chat UI (Frontend)
Responsibilities

Display survey as chat messages

Accept free-text responses

Render probes and next questions

Show “thinking…” state when AI is processing

Constraints

No direct LLM calls

No conversation logic

Stateless aside from session ID

Event Payload Example
{
  "session_id": "abc123",
  "event_type": "answer_submitted",
  "question_id": "Q3",
  "answer": "It was okay, I guess."
}

4.2 Survey Engine (Core Controller)

This is the authoritative state machine.

Responsibilities

Maintain survey state

Determine next action

Track probe attempts per question

Persist answers and metadata

Survey State Model
{
  "current_question_id": "Q3",
  "probe_count": 1,
  "answers": {
    "Q1": "...",
    "Q2": "..."
  }
}

Decision Flow

Receive answer

Run deterministic checks

Decide:

Accept answer

Trigger probe

Advance question

4.3 Rule-Based Evaluator (Non-AI)

Runs before any AI call.

Example Rules

Minimum character / word count

Empty or non-informative responses

Maximum probes per question

Example
if (answer.wordCount < MIN_WORDS) {
  return "needs_probe";
}


Goal: resolve 60–80% of cases without AI

4.4 AI Classification Layer (Lightweight)

Used only when rule-based checks are inconclusive.

Purpose

Classify answer quality — not generate text.

Input
{
  "question": "Tell me about your experience using the service",
  "question_intent": "experience_depth",
  "answer": "It was okay, I guess."
}

Output (Strict)
{
  "classification": "shallow"
}

Allowed Classifications

sufficient

shallow

unclear

off_topic

emotional (optional)

Constraints

Low token usage

No conversation history

Cached where possible

4.5 Probe Template System

Predefined, neutral probe library.

Probe Categories

shallow

unclear

off_topic

emotional

Example
shallow:
  - "Can you describe a specific moment?"
  - "What stood out to you?"
unclear:
  - "Can you clarify what you meant?"
off_topic:
  - "Could you relate this back to the question?"

Selection Logic

Random or round-robin

Avoid repeating same probe per question

4.6 Generative AI (Selective Use)

Used only when:

Max probes reached but answer still poor

User appears stuck

Reflection or summarization is required

Examples

Reflect back respondent’s answer

Ask a single neutral follow-up

Summarize long answers

5. Rate Limit & Performance Strategy
5.1 AI Call Minimization

No LLM calls from frontend

No full chat history sent

Classification before generation

5.2 Async Queue

All AI requests pass through a queue:

Redis / SQS / BullMQ

This smooths traffic spikes during:

Class sessions

Group interviews

5.3 Caching

Cache AI classification by:

hash(question_id + normalized_answer)

5.4 Graceful Degradation

If AI fails:

Use generic probe

Or proceed to next question

Never block survey progress

6. Question Definition Schema
{
  "id": "Q3",
  "text": "Tell me about your experience using the service",
  "intent": "experience_depth",
  "min_words": 20,
  "max_probes": 2,
  "probe_categories": ["shallow", "unclear"]
}

7. Answer Storage Schema
{
  "question_id": "Q3",
  "original_answer": "It was okay, I guess.",
  "final_answer": "It was okay, I guess. I mostly used it when...",
  "probe_count": 2,
  "ai_used": true,
  "timestamps": {
    "answered_at": "...",
    "completed_at": "..."
  }
}

8. Answer Explorer (Admin)
Features

View raw + final answers

See probe history

Filter by:

Probe count

AI involvement

Question

Analytics (Optional)

% of answers needing probes

Average probes per question

Drop-off points

9. Non-Goals (Explicit)

The system will NOT:

Debate respondents

Persuade or lead answers

Act as a therapist

Ask unsolicited follow-ups

Generate insights or analysis during data collection

10. Future Extensions (Out of Scope for v1)

Sentiment trend analysis

Adaptive question reordering

Interviewer persona styles

Multilingual probing

11. Success Criteria

Reduced shallow responses

Stable under concurrent users

No survey blocking due to AI failure

Feels like an interview, not a form

12. Implementation Priority

Survey Engine

Rule-Based Evaluator

Probe Template System

AI Classification Layer

Generative AI (last)

LASTLY USE GEMINI 2.5 FLASH

End of Specification