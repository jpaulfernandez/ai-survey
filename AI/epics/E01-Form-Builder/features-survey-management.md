# Feature Set: Survey Management

## Overview
Allows admins to manage the lifecycle of a survey project.

## User Stories
1.  **Create Survey:** As a researcher, I want to create a new survey with a title and internal description.
2.  **Define Objective:** As a researcher, I must define a "Research Objective" (hidden from respondents) that tells the AI what to focus on during probing.
3.  **Survey List:** As a researcher, I want to see a list of my surveys and their status (Draft, Published, Closed).
4.  **Publish:** As a researcher, I want to publish a survey to generate a public link for respondents.

## Acceptance Criteria
- [ ] CRUD operations for Survey entity.
- [ ] "Research Objective" field is mandatory before publishing.
- [ ] Public Link generation uses a unique slug or ID.
