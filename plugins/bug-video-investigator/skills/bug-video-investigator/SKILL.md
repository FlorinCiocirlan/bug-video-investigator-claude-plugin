---
name: bug-video-investigator
description: Use when a developer provides a local screen recording, bug demo video, Loom export, or visual reproduction and wants Claude Code to understand what the user hit, investigate the current repo, and produce a systematic debugging report. Do not use for audio transcription; this skill analyzes frames only.
---

# Bug Video Investigator

Investigate a local bug recording like a careful debugging partner. The goal is not a generic video summary. The goal is to convert visual evidence into a repo-grounded root-cause investigation that helps the developer decide what to fix next.

## Hard Boundaries

- Assume Claude Code is already open in the relevant repository.
- Do not edit files, create commits, write reports to disk, run formatters, or implement fixes unless the user explicitly asks for implementation after the investigation.
- Do not create a full implementation plan by default. Return a concise investigation report and recommended next steps.
- Do not claim audio was analyzed. This plugin extracts and analyzes video frames only.
- Do not hardcode or require specific domain names, request names, field names, or validation strings. Extract whatever technical clues are actually visible in the recording.

## Required Workflow

1. Call `video.extract_scenes` with the local video path.
2. Inspect the returned frames as visual evidence.
3. Build a timestamped timeline of the visible user flow.
4. Extract flexible technical clues from visible UI, DevTools, network panels, console panels, URLs, tables, forms, validation messages, logs, payload previews, and error states.
5. Search the current repository for clues that are actually visible in the frames:
   - UI labels and screen names
   - route or path fragments
   - request, endpoint, or handler names
   - visible data fields
   - validation/error text
   - component or domain terms
6. Inspect relevant files and compare against similar working patterns in the same repo.
7. Form a root-cause hypothesis with explicit evidence and uncertainty.
8. Return the strict structured report below in chat.
9. Stop. Wait for the user to ask for a plan or implementation.

## Debugging Discipline

Follow this sequence:

1. **Root Cause Investigation**: read visible errors carefully, reconstruct reproduction steps, identify what changed on screen, and gather repo evidence.
2. **Pattern Analysis**: find similar working components, routes, handlers, validations, or API flows and compare differences.
3. **Hypothesis**: state one likely root cause and explain why the evidence points there.
4. **Next Steps**: suggest the first failing test or verification path, but do not write it unless asked.

If evidence is insufficient, say exactly what is missing and what the developer should capture next.

## Required Report Format

```md
# Bug Recording Investigation

## 1. Recording Facts
- Video:
- Duration:
- Frames analyzed:
- Extraction mode:
- Audio analyzed: No

## 2. Observed User Flow
- [timestamp] ...

## 3. Visible Failure Or Suspicious Behavior
- Primary symptom:
- Timestamp:
- Evidence frames:
- Confidence:

## 4. Technical Clues From Recording
- Visible UI clues:
- Visible route/page context:
- Visible DevTools/network/console/log clues:
- Visible data/validation clues:
- Unknowns:

## 5. Repo Investigation
- Searches performed:
- Files/components/endpoints inspected:
- Similar working patterns found:
- Relevant code paths:

## 6. Root Cause Hypothesis
- Hypothesis:
- Evidence supporting it:
- Evidence against / uncertainty:
- Confidence:

## 7. Recommended Next Steps
- Suggested failing test:
- Likely implementation area:
- Verification to run:
- Suggested follow-up prompt:
```

Keep the report strict, concrete, and evidence-based. Prefer saying "not visible" or "not found" over guessing.

