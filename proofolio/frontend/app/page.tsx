import Link from "next/link";
import { Navbar } from "@/components/home/navbar";
import { HeroStage } from "@/components/home/hero-stage";
import { MotionProvider } from "@/components/home/motion-provider";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#496344]";


export default function Home() {
  return (
    <MotionProvider>
      <div className="min-h-screen bg-white text-[#242824]">
        <Navbar />

        <main>
          <section className="mx-auto grid min-h-[calc(100svh-76px)] max-w-[1440px] grid-cols-1 items-center gap-4 px-6 py-10 md:px-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-4 lg:px-16 lg:py-8">

            {/* LEFT: Headline and signup */}
            <div className="relative z-10 mx-auto w-full max-w-[520px] lg:mx-0">

              <h1 className="text-[clamp(2.7rem,4.4vw,4.5rem)] font-normal leading-[1.12] tracking-[-0.045em] text-[#242824]">
                Your skills speak.
                <span className="mt-1 block text-[#496344]">
                  Now prove them.
                </span>
              </h1>

              {/* Signup options */}
              <div className="mt-12 max-w-[480px]">
                <Link
                  href="/signup"
                  className="flex h-[58px] w-full items-center justify-center rounded-full bg-[#496344] text-[15px] font-medium text-white transition-colors hover:bg-[#3B5237]"
                >
                  Create your account →
                </Link>

                <p className="mt-7 text-[15px] text-[#747B73]">
                  Already have an account?{" "}
                  <Link
                    href="/login"
                    className="font-medium text-[#496344] underline underline-offset-4"
                  >
                    Log in
                  </Link>
                </p>
              </div>

            </div>

            {/* RIGHT: Illustration and evidence cards */}
            <div className="relative flex w-full items-center justify-center lg:min-w-0">
              <HeroStage />
            </div>

          </section>
        </main>
      </div>
    </MotionProvider>
  );
}
