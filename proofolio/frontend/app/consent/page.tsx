import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ConsentForm } from "./consent-form";

export default function ConsentPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col p-6 py-12">
      <h1 className="text-3xl font-semibold">Before you start</h1>
      <p className="mt-3 text-zinc-600 dark:text-zinc-400">
        Proofolio checks the skills on your resume. To do that, we need to store and process some of
        your data. Please read this and give your consent.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">What we store</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>
            <strong>Resume:</strong> the file you upload and the text we read from it.
          </li>
          <li>
            <strong>GitHub data:</strong> files and code from the public repos you connect. We only
            read; we never change anything on GitHub.
          </li>
          <li>
            <strong>Audio:</strong> your spoken viva answers, their recordings and transcripts.
          </li>
          <li>
            <strong>Video:</strong> the demo video you upload.
          </li>
          <li>
            <strong>Answers and code:</strong> your typed viva answers and the code you submit for the
            task.
          </li>
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Who can see it</h2>
        <p className="mt-3">
          An admin can see your full report: your resume, the evidence found, your answers, audio,
          video and the results. AI only suggests a score. A person makes the final decision.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">AI processing</h2>
        <p className="mt-3">
          To check your skills, your resume, code, answers, audio and video are sent to AI services
          (Groq and Gemini). We use their free tiers. Data sent to free-tier AI services may be used by
          the provider to improve their products.
        </p>
      </section>

      <Suspense fallback={<p className="mt-8">Loading...</p>}>
        <ConsentGate />
      </Suspense>
    </main>
  );
}

// Reads the session (request data), so it sits behind <Suspense>.
async function ConsentGate() {
  const user = await getCurrentUser();
  if (user.role === "admin" || user.hasConsent) redirect("/dashboard");
  return <ConsentForm />;
}
