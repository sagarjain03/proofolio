# Proofolio: phases

```mermaid
flowchart TD
    P0["0. Planning (done)"] --> P1["1. Setup, login, consent"]
    P1 --> P2["2. Code evidence"]
    P2 --> P3["3. Proof map"]
    P3 --> P4["4. Text viva"]
    P4 --> P5["5. Admin dashboard"]
    P5 --> P6["6. Voice viva"]
    P6 --> P7["7. Code task"]
    P7 --> P8["8. Demo video check"]
    P8 --> P9["9. Polish and launch"]
```

## Phase 0: Planning (done)
- [x] Idea, agents, stack, user flow

## Phase 1: Setup
- [ ] Next.js frontend and Express backend run locally
- [ ] Supabase project, tables, login
- [ ] Candidate and admin roles
- [ ] Consent screen

**Done when:** a user can log in and give consent locally. (Deploy moved to Phase 9.)

## Phase 2: Code evidence
- [ ] Resume upload and text extraction
- [ ] AI provider layer (Groq, Gemini backup)
- [ ] Claim Agent
- [ ] GitHub connect (read only)
- [ ] Code Agent

> **Note:** every backend route that accepts or processes candidate data (resume, GitHub data, answers, audio, video, code) must check consent on the server, not just the frontend pages. Reject with 403 if the candidate has no consent row for the current consent version.

**Done when:** each skill shows file and line, or "no evidence found".

## Phase 3: Proof map
- [ ] React Flow map
- [ ] Click a skill to see evidence

**Done when:** the map works on a real repo.

## Phase 4: Text viva
- [ ] Viva Agent with follow-up questions
- [ ] First version of Verdict Agent

**Done when:** ratings change based on answers.

## Phase 5: Admin dashboard
- [ ] Candidate list and report view
- [ ] Change ratings, add notes, record decision

**Done when:** an admin can fully review one candidate.

## Phase 6: Voice viva
- [ ] Audio recording
- [ ] Whisper transcription

**Done when:** a spoken answer gets rated.

## Phase 7: Code task
- [ ] Monaco editor
- [ ] Task Agent
- [ ] Run JS/TS tests in the browser

**Done when:** pass or fail appears in the report.

## Phase 8: Demo video check
- [ ] Video upload
- [ ] Gemini check with timestamps

**Done when:** claimed features are matched to timestamps.

## Phase 9: Polish and launch
- [ ] First deploy (Vercel and Render)
- [ ] Animations, report share
- [ ] Error and rate-limit handling
- [ ] Full end-to-end test

**Done when:** the public link works from start to end.
