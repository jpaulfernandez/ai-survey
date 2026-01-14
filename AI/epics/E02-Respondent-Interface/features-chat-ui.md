# Feature Set: Chat UI Experience

## Overview
The main interface where the interview takes place.

## User Stories
1.  **Chat Stream:** As a respondent, I see questions appear as chat bubbles from the "Interviewer".
2.  **Natural Conversation:** As a respondent, I want the AI to ask questions in a natural, conversational tone rather than reading the survey text verbatim. It should feel less robotic but must not lose the original question's intent.
3.  **Typing Area:** As a respondent, I have a text input area to type my answers.
4.  **Typing Indicators:** As a respondent, I see a "..." animation efficiently while the AI is generating the next question.
5.  **History:** As a respondent, I can scroll up to see previous questions and my answers (read-only).
6.  **Skip Question:** As a respondent, I can see a "Skip" button if the current question is not required.
7.  **Garbage Input Handling:** As a respondent, if I enter gibberish (e.g. "asdf") for a required question, the AI proceeds but tags the input as "Low Quality" in the background, rather than blocking me indefinitely.
8.  **Completion:** Upon finishing, I see a "Thank You" message and the session ends.

## Acceptance Criteria
- [ ] UI mimics a standard chat app (WhatsApp/Messenger style).
- [ ] Auto-scroll to bottom on new message.
- [ ] Input field disables while AI is "thinking".
- [ ] Mobile-responsive layout (virtual keyboard handling).
- [ ] Questions are paraphrased naturally by the AI, avoiding robotic 1:1 mapping of the config text.
- [ ] Skip button appears only for optional questions.
- [ ] Low-quality detection logic runs in the background; UI does not block user progress unless completely empty/invalid.
