# Feature Set: Analysis & Export

## Overview
The "Value Add" layer where AI helps synthesis and data is extracted.

## User Stories
1.  **AI Summary:** For every completed session, the AI generates a 3-5 sentence summary of the respondent's key points (aligned with research objective).
2.  **Quality Tag:** The system auto-tags the session as "High Effort" (avg >30 words per answer), "Medium Effort" (10-30 words), or "Low Effort" (<10 words or multiple skips).
3.  **Contradiction Detection (Per PDR 8.2):** As a researcher, the AI flags sessions where the respondent contradicts themselves between different answers.
4.  **Low-Effort Signals (Per PDR 8.2):** As a researcher, the AI flags sessions with repeated short answers (e.g., "good", "ok", "idk") as low-quality.
5.  **CSV Export:** As a researcher, I can download a CSV file containing all answers for external analysis in Excel/R/Python.

## Acceptance Criteria
- [ ] Summary generation happens asynchronously after submission.
- [ ] Quality heuristic (e.g., avg word count) is reliable.
- [ ] CSV export respects data privacy (headers match Question IDs).
