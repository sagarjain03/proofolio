import { Suspense } from "react";
import { GithubCallback } from "./github-callback";

export default function GithubCallbackPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col p-6 py-12">
      <h1 className="text-3xl font-semibold">GitHub</h1>
      {/* useSearchParams reads request data, so it sits behind <Suspense>. */}
      <Suspense fallback={<p className="mt-6">Loading...</p>}>
        <GithubCallback />
      </Suspense>
    </main>
  );
}
