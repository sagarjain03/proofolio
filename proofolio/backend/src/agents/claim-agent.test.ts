import { describe, expect, it } from "vitest";
import { AiUnavailableError, type GenerateJsonRequest, type GenerateJsonResult } from "../ai/index.js";
import { MAX_RESUME_CHARS, runClaimAgent, type ClaimAgentDeps } from "./claim-agent.js";

const RESUME = `Sagar Jain
sagar@example.com | +91 98765 43210 | linkedin.com/in/sagarjain
Skills: React, Node.js, Redis, Docker
Built a shopping cart with React and a Redis cache.`;

type Captured = { req?: GenerateJsonRequest<unknown> };

// Fake AI: records the request and returns the given output (checked by the agent's own schema).
function fakeAi(output: unknown, captured: Captured = {}): ClaimAgentDeps {
  return {
    generateJson: async <T,>(req: GenerateJsonRequest<T>): Promise<GenerateJsonResult<T>> => {
      captured.req = req as GenerateJsonRequest<unknown>;
      return { data: req.schema.parse(output), provider: "groq", model: "test-model" };
    },
  };
}

const okOutput = {
  skills: [
    { name: "React", category: "framework", quote: "Skills: React, Node.js" },
    { name: "react", category: "framework", quote: "shopping cart with React" },
    { name: "Redis", category: "database", quote: "a Redis cache" },
    { name: "Kubernetes", category: "tool", quote: "Deployed on Kubernetes clusters" },
  ],
  features: [
    { title: "Shopping cart", description: "Cart with cache", skills: ["React", "Redis"], quote: "Built a shopping cart" },
    { title: "Made up", description: "Not in resume", skills: ["Go"], quote: "Wrote a compiler in Go" },
  ],
};

describe("runClaimAgent", () => {
  it("never sends name, email, phone or links to the AI", async () => {
    const captured: Captured = {};
    await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi(okOutput, captured));
    const sent = `${captured.req?.system}\n${captured.req?.prompt}`;
    expect(sent).not.toMatch(/sagar/i);
    expect(sent).not.toMatch(/jain/i);
    expect(sent).not.toContain("example.com");
    expect(sent).not.toContain("98765");
    expect(sent).not.toContain("linkedin");
    expect(sent).toContain("Skills: React, Node.js, Redis, Docker");
  });

  it("drops claims whose quote is not in the resume and merges duplicate skills", async () => {
    const res = await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi(okOutput));
    expect(res.skills.map((s) => s.name)).toEqual(["React", "Redis"]);
    expect(res.features.map((f) => f.title)).toEqual(["Shopping cart"]);
    expect(res).toMatchObject({ provider: "groq", model: "test-model", truncated: false });
  });

  it("matches quotes ignoring case and extra spaces", async () => {
    const out = { skills: [{ name: "Docker", category: "tool", quote: "redis,   DOCKER" }], features: [] };
    const res = await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi(out));
    expect(res.skills).toHaveLength(1);
  });

  it("cuts long resumes and reports truncated", async () => {
    const captured: Captured = {};
    const long = "Skills: React. " + "x".repeat(MAX_RESUME_CHARS + 500);
    const res = await runClaimAgent({ resumeText: long, candidateName: "Sagar Jain" }, fakeAi({ skills: [], features: [] }, captured));
    expect(res.truncated).toBe(true);
    const resume = captured.req?.prompt.match(/<resume>\n([\s\S]*)\n<\/resume>/)?.[1] ?? "";
    expect(resume.length).toBe(MAX_RESUME_CHARS);
  });

  it("keeps good items when some are messy instead of rejecting everything", async () => {
    const out = {
      skills: [
        { name: "React", category: "Frontend", quote: "Skills: React" }, // unknown category -> other
        { name: "", category: "tool", quote: "Docker" }, // empty name -> dropped
        { name: "Redis", category: "DATABASE", quote: "a Redis cache" }, // case -> database
        { name: "Docker", quote: "Redis, Docker" }, // missing category -> other
        "not an object", // dropped
      ],
      features: [
        { title: "Shopping cart", description: "x".repeat(600), skills: ["React", 5], quote: "Built a shopping cart" },
        { title: "No quote", description: "d", skills: [] }, // missing quote -> dropped
      ],
    };
    const res = await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi(out));
    expect(res.skills).toEqual([
      { name: "React", category: "other", quote: "Skills: React" },
      { name: "Redis", category: "database", quote: "a Redis cache" },
      { name: "Docker", category: "other", quote: "Redis, Docker" },
    ]);
    expect(res.features).toHaveLength(1);
    expect(res.features[0]?.description).toHaveLength(400);
    expect(res.features[0]?.skills).toEqual(["React"]);
  });

  it("caps the number of skills at 40 instead of failing", async () => {
    const many = Array.from({ length: 45 }, (_, i) => ({ name: `Skill${i}`, category: "tool", quote: "Skills: React" }));
    const res = await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi({ skills: many, features: [] }));
    expect(res.skills).toHaveLength(40);
  });

  it("treats missing lists as empty", async () => {
    const res = await runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, fakeAi({ skills: [] }));
    expect(res.features).toEqual([]);
  });

  it("passes AI errors up unchanged", async () => {
    const deps: ClaimAgentDeps = {
      generateJson: async () => {
        throw new AiUnavailableError(30_000);
      },
    };
    await expect(runClaimAgent({ resumeText: RESUME, candidateName: "Sagar Jain" }, deps)).rejects.toBeInstanceOf(AiUnavailableError);
  });
});
