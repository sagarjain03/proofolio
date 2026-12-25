import Link from "next/link";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#proof-map", label: "Sample report" },
  { href: "#faqs", label: "FAQs" },
];

export function Navbar() {
  return (
    <header className="relative z-30 w-full border-b border-[#E6EBE3] bg-white">
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-6 md:px-10 lg:px-16">

        {/* Logo */}
        <Link
          href="/"
          className="text-[25px] font-medium tracking-tight text-[#242824]"
        >
          Proofolio<span className="text-[#496344]">.</span>
        </Link>

        {/* Navigation */}
        <nav className="hidden items-center gap-9 md:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[14px] font-normal text-[#454B45] transition-colors hover:text-[#496344]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-5">
          <Link
            href="/login"
            className="hidden text-[14px] font-normal text-[#353B35] transition-colors hover:text-[#496344] sm:block"
          >
            Log in
          </Link>

          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-full bg-[#496344] px-6 py-3 text-[14px] font-medium text-white transition-colors hover:bg-[#3B5237]"
          >
            Get started
            <span aria-hidden="true">→</span>
          </Link>
        </div>

      </div>
    </header>
  );
}
