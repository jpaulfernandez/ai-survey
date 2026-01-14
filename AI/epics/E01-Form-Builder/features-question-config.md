# Feature Set: Question Configuration

## Overview
The core builder interface for adding and configuring specific questions within a survey.

## User Stories
1.  **Add Questions:** As a researcher, I want to add questions of varying expected answers like long text, short text, part of a scale, or multiple choice
2.  **AI Category Tagging:** As a researcher, I need to tag each question with one of three categories to control AI behavior (per PDR Section 5.3):
    - **Profiling:** AI does not probe (except obvious invalid data like age = 120).
    - **Open-Ended:** AI asks up to 2 follow-ups if answer is vague, short, or ambiguous.
    - **Scale/Likert:** AI probes only on neutral/middle answers (e.g., "3 out of 5").
3.  **Required/Optional:** As a researcher, I want to mark questions as required or optional.

## Acceptance Criteria
- [ ] UI supports adding/reordering questions.
- [ ] AI Configuration Metadata is saved with each question.
- [ ] Validation ensures Question Text is not empty.
