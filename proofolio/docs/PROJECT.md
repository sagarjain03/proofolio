# Proofolio: Project Context

> "Prove what is written on your resume."

Last updated: 24 December 2026

## 1. What it is

Proofolio verifies the skills on a candidate's resume. It finds evidence in their GitHub code, asks them questions about **their own code** (text and voice), gives them a small code task, and builds a **proof map**. A human admin reviews the report and makes the final decision.

**Current status:** planning is complete. No code has been written yet.

**Time limit:** none. The full project will be built, one phase at a time.

## 2. Users

| User | What they do |
|---|---|
| Candidate | Gives consent, uploads resume, connects GitHub, takes viva and task |
| Admin | Reads the report, changes ratings, adds notes, decides |

## 3. Proof map ratings

| Rating | Meaning |
|---|---|
| 🟢 Green | Code found and candidate explained it |
| 🟡 Yellow | Code found but candidate could not explain it |
| 🔴 Red | No evidence found |

Red means "no evidence found", not "the candidate is lying". The work may be in a private or unshared repo.

## 4. Agents

| Agent | Job | Output |
|---|---|---|
| Claim Agent | Reads the resume | List of skills and features |
| Code Agent | Searches GitHub repos | Repo, file and line for each claim |
| Viva Agent | Asks questions and follow-ups on that code | Answers and transcript |
| Task Agent | Gives a small code change and checks it | Pass or fail with reason |
| Verdict Agent | Combines all evidence, checks demo video | Proof map and score |

An orchestrator (normal code, not an agent) runs them in order.

## 5. Architecture

```mermaid
flowchart LR
    C["Candidate"] --> FE["Next.js frontend"]
    A["Admin"] --> FE
    FE --> BE["Node.js + Express backend"]
    BE --> O["Orchestrator (LangGraph.js)"]
    O --> A1["Claim Agent"]
    O --> A2["Code Agent"]
    O --> A3["Viva Agent"]
    O --> A4["Task Agent"]
    O --> A5["Verdict Agent"]
    A2 --> GH["GitHub REST API"]
    A1 --> AI["AI provider layer"]
    A2 --> AI
    A3 --> AI
    A4 --> AI
    A5 --> AI
    AI --> GQ["Groq: text and Whisper"]
    AI --> GM["Gemini: video and backup"]
    BE --> DB[("Supabase: database, login, files")]
```

## 6. User flow

```mermaid
sequenceDiagram
    actor C as Candidate
    participant S as Proofolio
    participant G as GitHub
    actor H as Admin
    C->>S: Give consent, upload resume, connect GitHub
    S->>S: Claim Agent lists skills
    S->>G: Code Agent searches repos
    G-->>S: Files and lines
    S->>C: Viva question on own code
    C-->>S: Text or voice answer
    S->>C: Small code task
    C-->>S: Changed code
    S->>S: Verdict Agent builds proof map
    S->>H: Full report
    H->>S: Edit ratings, add notes, decide
```

## 7. Tech stack

| Part | Tool |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind |
| Animation and proof map | Framer Motion, React Flow |
| Code editor | Monaco Editor |
| Backend | Node.js, Express, TypeScript |
| Agents | LangGraph.js |
| Text AI | Groq (GPT-OSS or Qwen) |
| Voice to text | Whisper on Groq |
| Video and backup AI | Gemini API |
| GitHub data | GitHub REST API |
| Database and login | Supabase |

## 8. Phases

See `PHASES.md`.

## 9. Admin report contents

- Resume and claimed skills
- Proof map
- Evidence for each skill: repo, file, line
- Viva questions, answers, audio, transcript
- Code task result
- Demo video findings
- AI score with reason (a suggestion only)
- Admin notes and final decision

## 10. Deployment (free tiers)

| Part | Service | Limit |
|---|---|---|
| Frontend | Vercel Hobby | Personal, non-commercial use only |
| Backend | Render free | Sleeps after 15 minutes idle |
| Database and login | Supabase free | 500 MB, pauses after 7 days of low use |
| AI | Groq free | 10 requests/min, 100/day per chat model |
| AI backup | Gemini free | Check your exact limit in AI Studio |

Limits were checked on 24 December 2026 and can change.

## 11. Rules and risks

- Ask for consent before storing resume, audio or video.
- AI never makes the final hiring decision.
- Do not put other people's real resumes on free AI tiers.
- Keep API keys in environment variables, never in code.
- Run candidate code only in the browser or a sandbox, never directly on the server.
- A candidate may have copied a repo. The viva and task reduce this risk but do not remove it.

## 12. Next step

Start Phase 1.
