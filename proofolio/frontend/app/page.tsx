import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-semibold">Proofolio</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Prove what is written on your resume.
      </p>
      <div className="flex gap-4">
        <Link href="/login" className="rounded bg-black px-4 py-2 text-white dark:bg-white dark:text-black">
          Log in
        </Link>
        <Link href="/signup" className="rounded border border-zinc-300 px-4 py-2 dark:border-zinc-700">
          Sign up
        </Link>
      </div>
    </main>
  );
}
