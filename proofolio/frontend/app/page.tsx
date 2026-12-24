import Link from "next/link";
import { HeroStage } from "@/components/home/hero-stage";
import { MotionProvider } from "@/components/home/motion-provider";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#proof-map", label: "Sample report" },
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function DownIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3v10M4 9l4 4 4-4" />
    </svg>
  );
}

export default function Home() {
  return (
    <MotionProvider>
      <div className="flex-1 bg-ink font-sans text-paper">
        {/* Navbar */}
        <header className="relative z-20 mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto] items-center px-6 md:grid-cols-[1fr_auto_1fr] lg:px-10">
          <Link href="/" className={`justify-self-start rounded font-display text-xl font-bold tracking-tight ${focusRing}`}>
            Proofolio
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-9 text-sm font-medium text-paper/75 md:flex">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className={`rounded hover:text-paper ${focusRing}`}>
                {l.label}
              </a>
            ))}
            <Link href="/login" className={`rounded hover:text-paper ${focusRing}`}>
              Log in
            </Link>
          </nav>
          <Link
            href="/signup"
            className={`inline-flex items-center gap-2 justify-self-end rounded-full bg-accent px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper ${focusRing}`}
          >
            Get started
            <ArrowIcon />
          </Link>
        </header>

        <main>
          {/* Hero: on desktop it fills the first screen (navbar is 4rem). */}
          <section className="flex flex-col lg:h-[calc(100svh-4rem)] lg:min-h-[560px] lg:justify-center">
            <div className="px-6 pt-8 text-center lg:pt-4">
              <p className="inline-flex items-center gap-3 text-xs font-semibold tracking-[0.25em] text-paper/70">
                SKILL VERIFICATION
                <span aria-hidden="true" className="h-1 w-8 rounded-full bg-accent" />
              </p>
              <h1 className="mx-auto mt-4 max-w-5xl font-display text-[clamp(2.6rem,min(6.4vw,9.5svh),6rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">
                Your resume says it. Prove it<span className="text-accent">.</span>
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base text-paper/70 sm:text-lg">
                Proofolio finds the code behind each skill on your resume, then asks you about it.
              </p>
            </div>

            <HeroStage />

            <div className="relative z-10 flex flex-col items-center justify-center gap-3 px-6 pb-8 pt-6 sm:flex-row sm:gap-4">
              <Link
                href="/signup"
                className={`inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 font-semibold text-ink transition-colors hover:bg-paper sm:w-auto ${focusRing}`}
              >
                Verify my skills
                <ArrowIcon />
              </Link>
              <a
                href="#proof-map"
                className={`inline-flex w-full items-center justify-center gap-2.5 rounded-full border border-paper/30 px-6 py-3 font-semibold transition-colors hover:border-paper sm:w-auto ${focusRing}`}
              >
                <span className="grid size-5 place-items-center rounded-full bg-paper text-ink">
                  <DownIcon />
                </span>
                See sample report
              </a>
            </div>
          </section>
        </main>
      </div>
    </MotionProvider>
  );
}
