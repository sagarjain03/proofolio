import type { ReactNode } from "react";
import { Source_Serif_4 } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

const serif = Source_Serif_4({ subsets: ["latin"] });

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer: { text: string; linkText: string; href: string };
};

// Shared card for login, signup and the password reset pages.
// The card colour matches the background of desk_illustration.png, so the image has no visible edge.
export function AuthCard({ title, subtitle, children, footer }: Props) {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#F8F6F3] px-4 py-8 text-[#242824] sm:py-10">
      <div className="w-full max-w-[540px] rounded-[28px] border border-[#DDDFD3] bg-[#FCFAF8] px-6 pb-10 pt-7 shadow-[0_12px_32px_rgba(36,40,36,0.07)] sm:px-14">
        <Link
          href="/"
          className={`${serif.className} rounded-sm text-[25px] tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#496344]`}
        >
          Proofolio.
        </Link>

        {/* The PNG has wide empty margins; this window crops to the drawing. */}
        <div className="relative mx-auto mt-2 aspect-[2/1] w-full max-w-[330px] overflow-hidden">
          <Image
            src="/desk_illustration.png"
            alt=""
            width={1774}
            height={887}
            sizes="470px"
            loading="eager"
            className="absolute left-[-21%] top-[-20%] h-auto w-[142%] max-w-none"
          />
        </div>

        <h1
          className={`${serif.className} mt-6 text-center text-[32px] leading-tight tracking-[-0.02em] sm:text-[38px]`}
        >
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-center text-[15px] text-[#5F665E]">{subtitle}</p>}

        <div className="mt-7">{children}</div>

        <p className="mt-7 text-center text-[15px] text-[#5F665E]">
          {footer.text}{" "}
          <Link href={footer.href} className={authLinkClass}>
            {footer.linkText}
          </Link>
        </p>
      </div>
    </main>
  );
}

export const authLinkClass =
  "rounded-sm font-medium text-[#3B5237] underline underline-offset-4 hover:text-[#496344] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#496344]";
