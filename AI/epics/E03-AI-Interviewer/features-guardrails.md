# Feature Set: Guardrails & Safety

## Overview
Technical and prompt-level constraints to ensure the interview remains valid and safe.

## User Stories
1.  **Anti-Hallucination:** The AI never invents facts or introduces new concepts not mentioned by the respondent or the question.
2.  **Anti-Bias:** The AI never implies a "correct" answer (e.g., "Don't you think X is bad?" is forbidden).
3.  **Off-Topic Handling:** If I ask the AI "What is the capital of France?", it politely refuses and steers back to the survey question.
4.  **Token Limits:** The system prevents me from pasting entire books as answers.

## Acceptance Criteria
- [ ] Penetration testing with "jailbreak" attempts (trying to make AI be rude or biased).
- [ ] Token limit enforcement on input fields.
- [ ] "Refusal" logic is triggered for off-topic inputs.
