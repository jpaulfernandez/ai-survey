Product Design Requirements (PDR)

Project: AI-Assisted Interview Survey Web App
Purpose: Internal research tool for capstone projects (user interviews at scale)

1. Product Overview

This web application is an AI-assisted interview tool designed to collect higher-quality qualitative and quantitative responses than traditional surveys.

The tool should feel like a structured interview conducted via chat, not a form.
AI acts as a neutral interviewer whose sole role is to clarify, probe, and ensure understanding — never to lead, interpret, or persuade respondents.

This app is not the end product, but a research instrument to support academic and exploratory industry gap analysis.

2. Primary Goals
2.1 Core Goals

Reduce shallow, low-effort responses

Minimize respondent misunderstanding of questions

Increase completion rates (lower abandonment)

Improve usefulness of qualitative insights

Speed up synthesis for researchers

2.2 Success Indicators (MVP)

Total number of completed respondents

Response quality tagging (high / medium / low effort)

Abandonment rate

AI-generated conversation summaries aligned with research objective

3. User Roles
3.1 Admin / Researcher

Creates and manages surveys

Defines research objectives

Reviews and exports responses

Audits AI behavior via chat logs

3.2 Respondent

Participates in a chat-based interview

Can skip non-required questions

Explicitly consents to AI participation and data collection

4. App Architecture (High-Level)

The app consists of three main components:

Form Builder – survey creation and configuration

Interview Frontend – chat-based respondent experience

Answer Explorer – review, tagging, export, and synthesis support

Web-based, responsive for desktop and mobile.

5. Form Builder (Admin Experience)
5.1 Core Features (MVP)

Google Forms–like survey builder

Ability to create multiple surveys

Ability to save drafts

Ability to launch/publish surveys

Each survey includes:

Public survey title and description

Private research objective field (not visible to respondents)

Question list

Required vs optional flags

5.2 Question Types (MVP)

Short text

Long text

Multiple choice (single select)

Multiple choice (multi-select)

Likert scale

5.3 Question Categories & AI Behavior

Each question must be tagged internally as one of the following:

A. Profiling Questions (e.g. name, age, email)

AI must not intervene

Exception: obvious invalid entries (e.g. age = 120)

AI may ask one neutral clarification only if data is clearly invalid

B. Open-Ended Questions

AI may ask up to 2 follow-up questions

Follow-ups are allowed only if:

Answer is vague

Answer is too short

Answer is ambiguous or unclear

C. Scale / Likert Questions

AI does not probe by default

AI may probe only if response is neutral/middle

Example: “You selected 3 out of 5 — could you briefly explain why?”

5.4 AI Preview

Out of scope for MVP

No AI simulation during form creation

6. Interview Frontend (Respondent Experience)
6.1 Interaction Model

Fully chat-style interface

Inspired by Coursera AI Tutor

One question at a time

6.2 Entry Flow

Upon accessing the survey, the system must:

Display survey purpose (high-level)

Explain AI’s role as an interviewer

Show data privacy notice

Require explicit consent (Agree / Do Not Agree)

If consent is not given → exit survey.

6.3 Interview Rules (Visible to Respondent)

No right or wrong answers

Answer honestly based on experience

Can skip non-required questions

Responses are reviewed by researchers

6.4 Session Behavior

Survey restarts on page refresh

In-progress sessions are marked as abandoned

Abandoned sessions are auto-tagged

7. AI Interviewer Behavior (Critical Section)
7.1 AI Role Definition

The AI acts strictly as a neutral interviewer, not an analyst or advisor.

Its purpose is to:

Clarify meaning

Encourage specificity

Ensure the respondent understood the question

7.2 What the AI IS Allowed to Do

Ask for clarification (“Can you explain that a bit more?”)

Ask for examples (“Can you give a concrete example?”)

Ask experience-based follow-ups (“What happened next?”)

Summarize and confirm understanding (“So you’re saying X — is that correct?”)

7.3 What the AI MUST NEVER Do

Interpret answers

Suggest or imply “better” answers

Introduce new concepts

Reframe answers in a leading way

Challenge or debate the respondent

Push opinions or assumptions

All interpretation is reserved for the researcher, not the AI.

7.4 Adaptivity Rules

Short / vague response → gentle probe

Detailed response → acknowledge and proceed

Max follow-ups per question: 2

AI must always stay aligned with the research objective

7.5 Guardrails

AI must not allow respondent to hijack or derail the interview

AI must stay firm on the question flow

User responses have a max length limit (to control token usage)

8. Answer Explorer (Admin Dashboard)
8.1 Core Features (MVP)

View individual respondent sessions

Full chat log visibility for audit

Export responses to CSV

Mark responses as:

Completed

Abandoned

Filter by survey

8.2 AI-Assisted Analysis (MVP Scope)

AI should:

Generate a conversation summary per respondent

Tag responses with:

Response quality (high / medium / low effort)

Contradictions (if respondent contradicts themselves)

Low-effort signals (e.g. repeated short answers)

AI must not produce insights or conclusions, only flags and summaries.

9. Data & Privacy

PII allowed (name, email, contact)

Consent required before participation

AI prompts and responses are stored verbatim

Data deletion handled manually via admin request

No compliance requirements for MVP (GDPR/SOC2 out of scope)

10. Non-Goals (Explicitly Out of Scope for MVP)

Integrations (Notion, Slack, CRMs)

Advanced analytics dashboards

Audio/video responses

Multilingual support

AI-led insight generation or recommendations

Accessibility optimizations beyond baseline responsiveness

11. MVP Scope Summary

Included

Chat-based AI interview surveys

Mixed-method questions

AI clarification with strict guardrails

CSV export

Quality tagging

Audit logs

Excluded

Anything resembling automated analysis or conclusions

Enterprise features

External integrations

12. Design Philosophy 

Bias prevention > convenience

Neutrality over engagement

Research integrity over “smart” AI behavior

Deterministic rules > open-ended AI creativity