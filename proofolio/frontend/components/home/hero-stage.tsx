"use client";

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { SAMPLE_CANDIDATE, SAMPLE_CLAIMS, STATUS_LABEL, type SampleClaim } from "./sample-data";
import { StatusBadge, StatusIcon } from "./status-badge";

const STEP_MS = 2600;
const HOLD_STEPS = 2; // extra steps to hold the finished state before the loop restarts
const STATUS_TEXT = { verified: "text-verified", unclear: "text-unclear", missing: "text-missing" } as const;

const noopSubscribe = () => () => {};

type Line = { skill: string; d: string };

// Hero visual: a sample resume in front of a yellow circle. Skills are highlighted one by one,
// and each draws a line to a chip with its evidence and status.
export function HeroStage() {
  // Server render can't know the motion setting; apply it only after hydration.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const prefersReduced = useReducedMotion();
  const reduceMotion = hydrated && Boolean(prefersReduced);

  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const chipRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const inView = useInView(stageRef, { amount: 0.3 });

  // step 0..2 = highlight that claim; 3..(3+HOLD) = all done, holding.
  const [step, setStep] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);

  const total = SAMPLE_CLAIMS.length;
  const playing = !reduceMotion && inView;
  const doneCount = reduceMotion ? total : Math.min(step + 1, total);
  const activeSkill = !reduceMotion && step < total ? SAMPLE_CLAIMS[step].skill : null;
  const visible = SAMPLE_CLAIMS.slice(0, doneCount);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setStep((s) => (s + 1) % (total + HOLD_STEPS)), STEP_MS);
    return () => clearInterval(id);
  }, [playing, total]);

  // Lines from the card edge (at the skill's row) to its chip. Desktop only.
  const measure = useCallback(() => {
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card || window.innerWidth < 1024) return setLines([]);

    const s = stage.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const next: Line[] = [];
    for (const claim of SAMPLE_CLAIMS.slice(0, doneCount)) {
      const row = rowRefs.current[claim.skill];
      const chip = chipRefs.current[claim.skill];
      if (!row || !chip) continue;
      const r = row.getBoundingClientRect();
      const ch = chip.getBoundingClientRect();
      const left = claim.side === "left";
      const x1 = (left ? c.left - 6 : c.right + 6) - s.left;
      const y1 = r.top + r.height / 2 - s.top;
      const x2 = (left ? ch.right + 6 : ch.left - 6) - s.left;
      const y2 = ch.top + ch.height / 2 - s.top;
      const mid = (x1 + x2) / 2;
      next.push({ skill: claim.skill, d: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}` });
    }
    setLines(next);
  }, [doneCount]);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  const chip = (claim: SampleClaim) => (
    <AnimatePresence key={claim.skill}>
      {visible.includes(claim) && (
        <motion.div
          ref={(el: HTMLDivElement | null) => { chipRefs.current[claim.skill] = el; }}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, delay: 0.45 }}
          onAnimationComplete={measure}
          className="w-full max-w-60 rounded-xl bg-paper p-3.5 text-ink shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9)]"
        >
          <p className="font-display text-lg font-bold leading-none">{claim.skill}</p>
          <p className="mt-1.5 truncate font-mono text-xs text-ink/60">{claim.chip}</p>
          <div className="mt-2.5">
            <StatusBadge status={claim.status} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const left = SAMPLE_CLAIMS.filter((c) => c.side === "left");
  const right = SAMPLE_CLAIMS.filter((c) => c.side === "right");

  return (
    <div
      ref={stageRef}
      className="relative isolate flex flex-1 flex-col items-center overflow-hidden px-6 pt-6 lg:grid lg:h-[clamp(300px,52svh,560px)] lg:flex-none lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-14 lg:px-10 lg:pt-2"
    >
      {/* Yellow circle. Clipped by the stage, so it never adds horizontal scroll. */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-2 -z-10 aspect-square w-[min(92vw,520px)] -translate-x-1/2 rounded-full bg-accent lg:top-auto lg:bottom-0 lg:w-[min(600px,46vw,82svh)] lg:translate-y-[38%]"
      />

      {/* Left chips (desktop) */}
      <div className="hidden h-full max-h-80 flex-col items-end justify-around lg:flex">{left.map(chip)}</div>

      {/* Resume card */}
      <article
        ref={cardRef}
        aria-label="Sample resume"
        className="relative w-full max-w-72 -rotate-2 rounded-lg bg-paper px-6 py-5 text-ink shadow-[0_30px_60px_-25px_rgba(0,0,0,0.85)]"
      >
        <span className="inline-block rounded-full border border-ink/30 px-2 py-0.5 text-[11px] font-semibold text-ink/70">
          Sample
        </span>
        <p className="mt-2 font-display text-2xl font-bold tracking-tight">{SAMPLE_CANDIDATE.name}</p>
        <p className="text-sm text-ink/60">{SAMPLE_CANDIDATE.role}</p>

        <div className="mt-4 border-t border-ink/15 pt-3">
          <p className="text-xs font-bold text-ink/80">Skills</p>
          <ul className="mt-2 flex flex-col gap-1">
            {SAMPLE_CANDIDATE.skills.map((skill) => {
              const claim = visible.find((c) => c.skill === skill);
              return (
                <li key={skill} ref={(el) => { rowRefs.current[skill] = el; }} className="flex items-center justify-between gap-3">
                  <span className="relative px-1.5 py-0.5 text-base font-medium">
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-0 origin-left rounded-sm bg-accent"
                      initial={false}
                      animate={{ scaleX: skill === activeSkill ? 1 : 0 }}
                      transition={{ duration: 0.4, ease: [0.65, 0, 0.35, 1] }}
                    />
                    <span className="relative">{skill}</span>
                  </span>
                  {claim && (
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold ${STATUS_TEXT[claim.status]}`}>
                      <StatusIcon status={claim.status} className="size-3" />
                      <span className="sr-only">{STATUS_LABEL[claim.status]}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </article>

      {/* Right chips (desktop) */}
      <div className="hidden h-full max-h-80 flex-col items-start justify-around lg:flex">{right.map(chip)}</div>

      {/* Chips below the card (mobile and tablet) */}
      <div className="relative mt-6 grid w-full max-w-md gap-3 sm:grid-cols-3 sm:max-w-3xl lg:hidden">
        {SAMPLE_CLAIMS.map((claim) => (
          <div key={claim.skill} className={visible.includes(claim) ? "" : "invisible"}>
            <div className="rounded-xl bg-paper p-3.5 text-ink">
              <p className="font-display text-lg font-bold leading-none">{claim.skill}</p>
              <p className="mt-1.5 truncate font-mono text-xs text-ink/60">{claim.chip}</p>
              <div className="mt-2.5">
                <StatusBadge status={claim.status} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Connector lines: inside the stage only, so they can't reach the headline or buttons. */}
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 hidden size-full lg:block">
        {lines.map((line) => (
          <g key={line.skill}>
            <motion.path
              d={line.d}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth={6}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: "easeInOut" }}
            />
            <motion.path
              d={line.d}
              fill="none"
              stroke="var(--color-paper)"
              strokeWidth={2}
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: "easeInOut" }}
            />
          </g>
        ))}
      </svg>

      <p className="sr-only" aria-live="polite">
        {visible.map((c) => `${c.skill}: ${c.chip}`).join(". ")}
      </p>
    </div>
  );
}
