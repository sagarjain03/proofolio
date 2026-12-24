// Sample data for the home page. Not a real candidate.

export type ProofStatus = "verified" | "unclear" | "missing";

export type SampleClaim = {
  skill: string;
  status: ProofStatus;
  /** Short evidence line shown on the hero chip. */
  chip: string;
  /** Which side of the resume card the chip sits on (desktop). */
  side: "left" | "right";
};

export const STATUS_LABEL: Record<ProofStatus, string> = {
  verified: "Verified",
  unclear: "Can't explain",
  missing: "No evidence",
};

export const SAMPLE_CANDIDATE = {
  name: "Sagar Jain",
  role: "Full-stack and AI developer",
  // All skills listed on the resume; only those in SAMPLE_CLAIMS are checked in the hero.
  skills: ["React", "Node.js", "Redis", "Docker"],
};

export const SAMPLE_CLAIMS: SampleClaim[] = [
  { skill: "React", status: "verified", chip: "CartDrawer.tsx, line 18", side: "left" },
  { skill: "Redis", status: "unclear", chip: "cache.ts, line 9", side: "right" },
  { skill: "Docker", status: "missing", chip: "No Dockerfile in 6 repos", side: "left" },
];
