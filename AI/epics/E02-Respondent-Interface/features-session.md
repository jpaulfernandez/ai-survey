# Feature Set: Session Management

## Overview
Handles the technical state of the interview to prevent data loss.

## User Stories
1.  **Session Restart (Per PDR 6.4):** As a respondent, if I refresh the page during an incomplete survey, the survey restarts from the beginning. My previous in-progress session is marked as "Abandoned" in the backend.
2.  **Abandonment Tracking:** If I close the tab and don't return, the system marks my session as "Abandoned" after 30 minutes of inactivity (handled by backend cron job).
3.  **Completion Lock:** Once I have completed the survey, the chat interface disables further input. I cannot continue the conversation.
4.  **Reset Behavior:** If I refresh the page *after* completion, the session resets and I start a fresh survey (unlike during the interview where it resumes).

## Acceptance Criteria
- [ ] Session ID is preserved (e.g., via LocalStorage or URL param).
- [ ] On reload, previous chat history is re-fetched.
- [ ] Answers are saved to the server *immediately* upon submission, not at the end of the survey.
- [ ] Completed sessions are read-only (input disabled).
- [ ] Refreshing a completed session clears local state/starts new.
