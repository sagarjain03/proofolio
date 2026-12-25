// Real API call with a harmless prompt (no candidate data).
// Usage: npm run ai:smoke            (Groq first)
//        npm run ai:smoke -- --gemini (Gemini first)
import { z } from "zod";
import { AiError, AiUnavailableError, generateJson } from "../src/ai/index.js";

const prefer = process.argv.includes("--gemini") ? "gemini" : "groq";

try {
  const res = await generateJson({
    system: "You extract skills. Reply only with a JSON object.",
    prompt: 'Text: "I built a todo app with React and stored data in PostgreSQL." Return {"skills": string[]}.',
    schema: z.object({ skills: z.array(z.string()) }),
    prefer,
  });
  console.log(JSON.stringify(res, null, 2));
} catch (err) {
  if (err instanceof AiError) console.error(`AiError kind=${err.kind} provider=${err.provider}: ${err.message}`);
  else if (err instanceof AiUnavailableError) console.error(`All providers busy. Retry after ${err.retryAfterMs} ms.`);
  else console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
