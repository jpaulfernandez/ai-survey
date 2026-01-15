┌───────────────────────────────┐
│        RESPONDENT UI          │
│   (Chat-based Survey Frontend)│
└───────────────┬───────────────┘
                │
                │ answer_submitted
                ▼
┌───────────────────────────────┐
│        SURVEY ENGINE          │
│   (State Machine Controller)  │
└───────────────┬───────────────┘
                │
                │
        ┌───────▼────────┐
        │ RULE-BASED      │
        │ EVALUATOR       │
        │ (Non-AI Checks) │
        └───────┬────────┘
                │
     ┌──────────┴───────────┐
     │                      │
     │ rules resolve        │ rules inconclusive
     │ (advance / skip)     │
     │                      │
     ▼                      ▼
┌───────────────┐    ┌────────────────────────┐
│ NEXT QUESTION │    │ AI POSTURE CLASSIFIER  │
│ OR END        │    │ (Low-token, Fast)      │
└───────────────┘    └────────────┬───────────┘
                                   │
                                   │ posture
                                   ▼
                         ┌───────────────────────┐
                         │ RESPONSE STRATEGY     │
                         │ SELECTOR              │
                         └────────────┬──────────┘
                                      │
        ┌─────────────────────────────┼─────────────────────────────┐
        │                             │                             │
        ▼                             ▼                             ▼
┌───────────────┐         ┌────────────────────┐        ┌────────────────────┐
│ ACKNOWLEDGE & │         │ GENTLE / CLARIFYING│        │ RESPECT / NORMALIZE │
│ ADVANCE       │         │ PROBE               │        │ & MOVE ON           │
└───────┬───────┘         └──────────┬─────────┘        └──────────┬─────────┘
        │                              │                              │
        │                              │                              │
        ▼                              ▼                              ▼
┌───────────────────────────────┐
│    CHAT RESPONSE GENERATOR    │
│ (Template-driven, Warm Tone)  │
└───────────────┬───────────────┘
                │
                │ message_to_user
                ▼
┌───────────────────────────────┐
│        RESPONDENT UI          │
│   (Next Question or End)      │
└───────────────────────────────┘
