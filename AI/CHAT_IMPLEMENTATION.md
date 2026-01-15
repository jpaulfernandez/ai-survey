# AI Chat Token Optimization - Implementation Plan

> **Document Type:** Implementation Plan  
> **Version:** 1.0  
> **Status:** Draft for Review  
> **Reference:** [CHAT_PDR.md](file:///Users/polaris/projects/ai-survey/AI/CHAT_PDR.md)

## Problem Statement

The current chat implementation in [route.ts](file:///Users/polaris/projects/ai-survey/src/app/api/chat/route.ts) calls the AI (Gemini 2.0 Flash) for **every user response**, building a comprehensive system prompt with the full survey context each time. This approach:

- Consumes tokens on every message (~1000-1500 tokens per request)
- Makes AI calls even for simple profiling questions that don't need probing
- Lacks deterministic evaluation before resorting to AI
- Sends full question lists and answered questions context repeatedly

The CHAT_PDR recommends a **"Deterministic logic first, AI second"** architecture that can resolve 60-80% of cases without AI involvement.

---

## Current State Analysis

### Existing Infrastructure ✅

The codebase already has foundational elements that align with the PDR:

| Element | Current State | Location |
|---------|--------------|----------|
| Question Categories | ✅ `category` field with `profiling`, `open_ended`, `scale` | [QuestionSets.ts:125-141](file:///Users/polaris/projects/ai-survey/src/collections/QuestionSets.ts) |
| Follow-up Tracking | ✅ `followUpCount` field on Sessions | [Sessions.ts:74-80](file:///Users/polaris/projects/ai-survey/src/collections/Sessions.ts) |
| Answer Storage | ✅ `originalAnswer` and `finalAnswer` fields | [Responses.ts:44-57](file:///Users/polaris/projects/ai-survey/src/collections/Responses.ts) |
| Word Count Tracking | ✅ Auto-calculated on Responses | [Responses.ts:135-145](file:///Users/polaris/projects/ai-survey/src/collections/Responses.ts) |

### What Needs Changing ⚠️

| Issue | Current Behavior | PDR Recommendation |
|-------|-----------------|-------------------|
| AI Call Frequency | Every message triggers AI | Only when rule-based checks are inconclusive |
| Answer Evaluation | AI evaluates all answers | Rule-based evaluator first (word count, empty check) |
| Probe Selection | AI generates probes | Predefined probe template library |
| AI Classification | Full generative prompt | Lightweight classification-only call |

---

## Proposed Changes

### Component 1: Rule-Based Evaluator

#### [NEW] [answerEvaluator.ts](file:///Users/polaris/projects/ai-survey/src/lib/chat/answerEvaluator.ts)

Create a deterministic evaluator that runs **before** any AI call:

```typescript
interface EvaluationResult {
  status: 'accept' | 'needs_probe' | 'needs_ai_classification'
  reason?: string
}
```

**Evaluation Rules:**
1. **Empty check**: `answer.trim().length === 0` → `needs_probe`
2. **Minimum words**: 
   - `profiling` category: ≥1 word → `accept`
   - `open_ended` category: <10 words → `needs_probe`
   - `scale` category: Must match an option value → `accept`
3. **Max probes reached**: `probeCount >= 2` → `accept` (move on)
4. **Non-informative patterns**: Regex for "idk", "n/a", single characters → `needs_probe`
5. **Inconclusive**: Falls through to `needs_ai_classification`

**Expected Impact:** 60-80% of answers resolved without AI.

---

#### [NEW] [probeTemplates.ts](file:///Users/polaris/projects/ai-survey/src/lib/chat/probeTemplates.ts)

Predefined, neutral probe library:

```typescript
const probeTemplates = {
  shallow: [
    "Can you describe a specific moment or example?",
    "What stood out to you most about that?",
    "Could you tell me more about what you mean?"
  ],
  unclear: [
    "Can you clarify what you meant by that?",
    "I want to make sure I understand - could you elaborate?"
  ],
  off_topic: [
    "That's interesting. Could you relate this back to the question?",
    "I'd love to hear more about that in relation to the survey topic."
  ],
  too_short: [
    "Thanks for that. Could you expand on your answer a bit?",
    "I'd appreciate a bit more detail if you're comfortable sharing."
  ]
}
```

**Selection Logic:**
- Round-robin within category to avoid repetition
- Track used probes per question in session state

---

### Component 2: Lightweight AI Classification

#### [NEW] [aiClassifier.ts](file:///Users/polaris/projects/ai-survey/src/lib/chat/aiClassifier.ts)

Only called when rule-based evaluation returns `needs_ai_classification`:

**Input (minimal tokens):**
```json
{
  "question": "Tell me about your experience using the service",
  "questionIntent": "experience_depth",
  "answer": "It was okay, I guess."
}
```

**Output (strict enum):**
```json
{
  "classification": "shallow"
}
```

**Allowed Classifications:** `sufficient`, `shallow`, `unclear`, `off_topic`

**Token Savings:** ~50-100 tokens per classification vs ~1000+ for full generative

---

### Component 3: Refactored Chat API

#### [MODIFY] [route.ts](file:///Users/polaris/projects/ai-survey/src/app/api/chat/route.ts)

Refactor the POST handler with the new architecture:

```
User Answer
    ↓
Rule-Based Evaluator
    ↓ (if needs_ai_classification)
AI Classification (lightweight)
    ↓
Probe Selector (template-based)
    ↓
Response Builder (deterministic + optional AI polish)
```

**Key Changes:**
1. Add rule-based evaluation before any AI call
2. Track probe attempts per question in session state
3. Use probe templates instead of AI-generated probes
4. Only use generative AI for: final summary, complex stuck scenarios
5. Add caching layer for AI classifications (hash of question+normalized_answer)

---

### Component 4: Session State Enhancement

#### [MODIFY] [Sessions.ts](file:///Users/polaris/projects/ai-survey/src/collections/Sessions.ts)

Add fields to track probe state:

```typescript
{
  name: 'probeHistory',
  type: 'json',
  admin: {
    description: 'Tracks used probes per question: { [questionId]: string[] }'
  }
},
{
  name: 'aiCallCount',
  type: 'number',
  defaultValue: 0,
  admin: {
    description: 'Total AI API calls made for this session'
  }
}
```

---

### Component 5: Graceful Degradation

If AI classification fails:
1. Use generic probe from template
2. OR proceed to next question
3. Never block survey progress
4. Log failure for monitoring

---

## File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `src/lib/chat/answerEvaluator.ts` | **NEW** | Rule-based answer evaluation logic |
| `src/lib/chat/probeTemplates.ts` | **NEW** | Predefined neutral probe library |
| `src/lib/chat/aiClassifier.ts` | **NEW** | Lightweight AI classification layer |
| `src/lib/chat/surveyEngine.ts` | **NEW** | Core controller/state machine |
| `src/app/api/chat/route.ts` | **MODIFY** | Integrate new architecture |
| `src/collections/Sessions.ts` | **MODIFY** | Add `probeHistory`, `aiCallCount` fields |
| `src/app/(frontend)/survey/[slug]/chat/ChatInterface.tsx` | **MODIFY** | Minor updates for new response format |

---

## Verification Plan

### Unit Tests (New)

Create unit tests for the new modules:

```bash
pnpm test src/lib/chat/answerEvaluator.test.ts
pnpm test src/lib/chat/probeTemplates.test.ts
```

**Test Coverage:**
- [ ] `answerEvaluator`: Empty answers → `needs_probe`
- [ ] `answerEvaluator`: Short open-ended answers (<10 words) → `needs_probe`
- [ ] `answerEvaluator`: Profiling answers accepted with 1+ word
- [ ] `answerEvaluator`: Max probes reached → `accept`
- [ ] `probeTemplates`: Round-robin selection works
- [ ] `probeTemplates`: No duplicate probes for same question

### Integration Tests

Run existing integration test infrastructure:

```bash
pnpm test:integration
```

### Manual Verification

**Step 1: Verify Rule-Based Evaluation Works**
1. Start dev server: `pnpm dev`
2. Open a survey chat
3. Give a one-word answer like "fine" to an open-ended question
4. Verify you receive a **template-based probe** (not AI-generated)
5. Check server logs for "Rule-based probe" or similar indicator

**Step 2: Verify Token Reduction**
1. Complete a full survey interview
2. Check `aiCallCount` in the Sessions table
3. Compare with previous implementation (should be 60-80% fewer AI calls)

**Step 3: Verify Graceful Degradation**
1. Temporarily set invalid API key
2. Complete survey - should not block, should use generic probes

---

## Questions for User Review

> [!IMPORTANT]
> Please review and provide feedback on the following:

1. **Caching Strategy**: Should we implement Redis/in-memory caching for AI classifications, or is database-level caching sufficient for v1?

NO

2. **Probe Template Content**: The sample probes are generic. Would you like to customize them for your specific research context?
No need for now

3. **AI Summary**: The PDR mentions using generative AI for "reflection or summarization" - should this be included in v1, or deferred?
Yes

4. **Queue System**: The PDR recommends an async queue (Redis/BullMQ) for AI requests. Is this needed for expected load, or can v1 use direct calls with retry logic (which already exists)?
Use the direct calls with retry logic first.
