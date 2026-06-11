---
name: MCQ interview answer format
description: How the AI interview question/answer format works — JSON from Gemini, MCQ UI in client, composed answerText for history
---

## The rule
`generateQuestion` returns `{ questionText: string; mcqOptions: string[] }` (not a plain string).
The client renders tap-to-select option buttons; answers are submitted as `{ selectedOptions, otherText, multiSelect }`.
The server composes a readable `answerText` from those fields and stores it in DB for Gemini history.

**Why:** Textarea answers are hard for students on mobile. MCQ options are faster to tap and produce more structured data for the career profile AI.

**How to apply:**
- `buildPrompt` in `gemini.ts` asks for `{ "question": "...", "options": [...] }` JSON — no markdown code blocks
- Do NOT use `json: true` / `response_format: json_object` — the aicredits.in proxy truncates the response mid-JSON string when this flag is set, causing `Unterminated string in JSON` errors. Rely on prompt instruction + regex fallback instead.
- Also send `max_completion_tokens` alongside `max_tokens` — proxy may use either parameter name. Use 1500 tokens for question generation.
- `tryParseQuestionJson(raw)` tries full `JSON.parse` first, then falls back to regex extraction of `"question"` and `"options"` keys from partial/malformed JSON.
- `OTHER_ID = "__other__"` sentinel: client adds "Other" option always; server filters it out when composing answerText
- `composeAnswerText(selectedOptions, otherText)` in answer route: regular options joined with ", "; "Other: {text}" appended with "; " separator
- Recovery path in answer route is checked BEFORE answer validation — retries don't need a valid answer body
- `multiSelect` toggle: OFF = single-select (radio style), ON = multi-select (checkbox style); switching to OFF keeps only first selected
