# Proofolio

"Prove what is written on your resume."

## Setup

Needs: Node.js (LTS), Git, Claude Code. Run these inside the `proofolio` folder.

```bash
git init

npx create-next-app@latest frontend --typescript --tailwind --app --disable-git

mkdir backend
cd backend
npm init -y
npm install express cors dotenv zod @langchain/langgraph @langchain/core @langchain/groq @supabase/supabase-js
npm install -D typescript tsx @types/express @types/node @types/cors
npx tsc --init
cd ..
```

Copy `.env.example` to `backend/.env` and add your keys.

Then run `claude` in the `proofolio` folder and type:

> Read CLAUDE.md and docs. Start Phase 1. Show the plan first.
