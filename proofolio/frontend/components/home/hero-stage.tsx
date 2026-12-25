import Image from "next/image";
import {
  SAMPLE_CANDIDATE,
  SAMPLE_CLAIMS,
  STATUS_LABEL,
  type ProofStatus,
  type SampleClaim,
} from "./sample-data";
import { StatusIcon } from "./status-badge";

// Soft tints that sit with the illustration: leaf green, butter and peach.
const TINT: Record<ProofStatus, { card: string; text: string; line: string }> = {
  verified: { card: "border-[#A6CB90] bg-[#CDE5BC]", text: "text-[#285C36]", line: "#8FBC7A" },
  unclear: { card: "border-[#EFDDA6] bg-[#FCF2D4]", text: "text-[#7D5A10]", line: "#E2C672" },
  missing: { card: "border-[#F0CDBD] bg-[#FBE7DD]", text: "text-[#9A4A32]", line: "#E5AC95" },
};

// Everything in the scene is sized in cqw (1cqw = 1% of the illustration's width), so it
// scales with the picture and stays in the empty space between the girl and the plant.
// Line coordinates use the same unit.
const SCENE: Record<string, { card: string; line: string }> = {
  React: {
    card: "left-[49cqw] top-[14cqw]",
    line: "M69.6 24 C65.5 24 67 17.2 62.5 17.2",
  },
  Redis: {
    card: "left-[91cqw] top-[19cqw]",
    line: "M87.6 29.6 C90.8 29.6 87.5 22.2 91.5 22.2",
  },
  Docker: {
    card: "left-[51.5cqw] top-[33cqw]",
    line: "M69.8 33.3 C67 33.3 68 36.2 65 36.2",
  },
};

// Plain CSS animation, so it runs even before (or without) client JavaScript.
// One shared loop: the resume pops, each claim appears in turn, all hold, then fade out.
const LOOP = "12s ease-in-out infinite both";
const SCENE_CSS = `
@keyframes proof-resume {
  0%, 100% { scale: 0.92; }
  4% { scale: 1.08; }
  7% { scale: 0.99; }
  9%, 95% { scale: 1; }
}${SAMPLE_CLAIMS.map((_, i) => {
  const start = 9 + i * 10; // % of the loop
  return `
@keyframes proof-line-${i} {
  0%, ${start}% { stroke-dashoffset: 1; opacity: 1; }
  ${start + 5}%, 94% { stroke-dashoffset: 0; opacity: 1; }
  98%, 100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes proof-card-${i} {
  0%, ${start + 4}% { opacity: 0; scale: 0.85; }
  ${start + 8}% { opacity: 1; scale: 1.04; }
  ${start + 10}%, 94% { opacity: 1; scale: 1; }
  98%, 100% { opacity: 0; scale: 0.97; }
}`;
}).join("")}`;

function Status({ status, icon }: { status: ProofStatus; icon: string }) {
  return (
    <span className={`flex items-center gap-[0.35em] whitespace-nowrap font-medium ${TINT[status].text}`}>
      <StatusIcon status={status} className={icon} />
      {STATUS_LABEL[status]}
    </span>
  );
}

function SceneCard({ claim, index }: { claim: SampleClaim; index: number }) {
  return (
    <div
      style={{ animation: `proof-card-${index} ${LOOP}` }}
      className={`absolute w-[14cqw] rounded-[1.2cqw] border p-[1.1cqw] text-[1.35cqw] leading-[1.9cqw] ${TINT[claim.status].card} ${SCENE[claim.skill].card}`}
    >
      <p className="mb-[0.2cqw] text-[1.7cqw] font-medium leading-[2.2cqw] text-[#242824]">
        {claim.skill}
      </p>
      <Status status={claim.status} icon="size-[1.2cqw]" />
    </div>
  );
}

// Sample resume with the result for each skill.
function ProofScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 hidden xl:block"
    >
      <style href="proof-scene" precedence="default">
        {SCENE_CSS}
      </style>

      <svg
        viewBox="0 0 100 100"
        className="absolute left-0 top-0 size-[100cqw]"
        fill="none"
      >
        {SAMPLE_CLAIMS.map((claim, i) => (
          <path
            key={claim.skill}
            d={SCENE[claim.skill].line}
            pathLength={1}
            stroke={TINT[claim.status].line}
            strokeWidth={0.28}
            strokeDasharray="1 2"
            style={{ animation: `proof-line-${i} ${LOOP}` }}
          />
        ))}
      </svg>

      <div
        style={{ animation: `proof-resume ${LOOP}` }}
        className="absolute left-[69cqw] top-[14cqw] w-[19cqw] -rotate-2 overflow-hidden rounded-[1.2cqw] border border-[#D3E0CB] bg-white shadow-[0_1.2cqw_3cqw_rgba(73,99,68,0.18)]"
      >
        <div className="bg-[#DDEBD3] px-[1.3cqw] py-[1.4cqw]">
          <p className="text-[2cqw] font-medium leading-[2.4cqw] text-[#242824]">
            {SAMPLE_CANDIDATE.name}
          </p>
          <p className="mt-[0.2cqw] whitespace-nowrap text-[1.35cqw] leading-[1.8cqw] text-[#496344]">
            {SAMPLE_CANDIDATE.role}
          </p>
        </div>
        <ul className="px-[1.3cqw] py-[1cqw]">
          {SAMPLE_CANDIDATE.skills.map((skill) => {
            const index = SAMPLE_CLAIMS.findIndex((c) => c.skill === skill);
            const claim = SAMPLE_CLAIMS[index];
            return (
              <li
                key={skill}
                className="flex h-[3.1cqw] items-center justify-between text-[1.55cqw] text-[#242824]"
              >
                {skill}
                {claim && (
                  <span
                    style={{ animation: `proof-card-${index} ${LOOP}` }}
                    className={`grid size-[2.1cqw] place-items-center rounded-full border ${TINT[claim.status].card} ${TINT[claim.status].text}`}
                  >
                    <StatusIcon status={claim.status} className="size-[1.2cqw]" />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {SAMPLE_CLAIMS.map((claim, i) => (
        <SceneCard key={claim.skill} claim={claim} index={i} />
      ))}
    </div>
  );
}

export function HeroStage() {
  return (
    <div className="relative mx-auto w-full max-w-[900px]">

      {/* Illustration, with the animated proof scene in its empty area */}
      <div className="@container relative aspect-[1.2/1] w-full">
        <Image
          src="/girl_illustration.png"
          alt="A developer working at her laptop"
          fill
          priority
          sizes="(max-width: 768px) 100vw, 55vw"
          className="object-contain"
        />
        <ProofScene />
      </div>

      {/* Smaller screens: cards below the illustration */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 xl:hidden">
        {SAMPLE_CLAIMS.map((claim) => (
          <div
            key={claim.skill}
            className={`rounded-xl border p-3 text-xs ${TINT[claim.status].card}`}
          >
            <p className="mb-1 text-sm font-medium text-[#242824]">{claim.skill}</p>
            <Status status={claim.status} icon="size-3" />
          </div>
        ))}
      </div>

    </div>
  );
}
