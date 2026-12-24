# Proofolio: rules for Claude

Read `docs/PROJECT.md` and `docs/PHASES.md` before starting any work.

## GitHub and git (strict)
- Never push, pull, merge, rebase or force anything.
- Never create or change repos, branches on remote, pull requests, issues, releases or GitHub settings.
- Never use the `gh` command or any GitHub tool.
- Never change git remotes or git config.
- Do not commit unless I ask. When a task is done, suggest a commit message; I will run it.
- If something needs GitHub, give me the command and stop.
- Never work around a blocked command with another command or a script.

Note: the Code Agent in our app reads GitHub through the REST API. Writing that code is fine. The code must only read, never write.

## How to work
- Work on one phase only, the one I name.
- Before coding, show a short plan and wait for my yes.
- Ask before adding a new library or changing the database schema.
- After a task, tell me how to test it.
- Tick the checkbox in `docs/PHASES.md` only after I confirm it works.

## Code
- TypeScript everywhere. No `any` unless there is a reason in a comment.
- AI provider calls live only in `backend/src/ai/`.
- Validate all input with zod.
- Secrets only in `.env`. Never read, print or commit `.env`.
- Never run candidate code on the server.

## Talking to me
- Simple Hinglish, short, only what I asked.
