# Feature Set: Conversational Logic

## Overview
Defines the decision tree and prompt engineering for the AI's responses.

## User Stories
1.  **Question Paraphrasing:** The AI receives the raw survey question but asks it in its own "voice" to maintain flow. It must not change the meaning or required data type.
2.  **Vague Probing:** If my answer is "It was good", the AI asks "Can you elaborate on what specifically made it good?"
3.  **Clarification:** If my answer is ambiguous, the AI asks for clarification before moving on.
4.  **Transition:** Once an answer is sufficient (or max follow-ups reached), the AI gracefully transitions to the next survey question.
5.  **Limits:** The AI never asks more than 2 follow-up questions per main survey question to avoid fatigue.

## Acceptance Criteria
- [ ] System Prompt enforces "Neutral Observer" persona.
- [ ] Logic correctly identifies "Short/Vague" vs "Detailed" answers.
- [ ] System Prompt instructs AI to paraphrase the next question naturally while preserving intent.
- [ ] Context window includes the current Question and User's previous answer.
- [ ] Max depth counter works (hard stop after 2 probes).
