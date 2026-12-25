import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import { z } from "zod";
import { env } from "./env.js";
import { getAuth, requireAuth } from "./auth.js";
import { resumeRouter } from "./resume.js";
import { claimsRouter } from "./claims.js";
import { githubRouter } from "./github/routes.js";

const app = express();
app.use(cors({ origin: "http://localhost:3000" }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const profileSchema = z.object({ role: z.enum(["candidate", "admin"]) });

// Current user. The role always comes from the database, never from the token.
app.get("/me", requireAuth, async (_req, res) => {
  const { user, supabase } = getAuth(res);

  // RLS: the user can only read their own profile row.
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    console.error("GET /me profile lookup failed:", error.message);
    res.status(500).json({ error: "Could not load profile" });
    return;
  }

  const profile = profileSchema.safeParse(data);
  if (!profile.success) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }

  res.json({ id: user.id, email: user.email, role: profile.data.role });
});

app.use("/resume", resumeRouter);
app.use("/claims", claimsRouter);
app.use("/github", githubRouter);

// Last: turn errors into JSON. Logs only the message, never request data or keys.
const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const type = typeof err === "object" && err !== null && "type" in err ? err.type : undefined;
  if (type === "entity.too.large") {
    res.status(413).json({ error: "File is larger than 5 MB." });
    return;
  }
  console.error("Unhandled error:", err instanceof Error ? err.message : "unknown");
  res.status(500).json({ error: "Something went wrong" });
};
app.use(errorHandler);

app.listen(env.PORT, () => console.log(`Backend on port ${env.PORT}`));
