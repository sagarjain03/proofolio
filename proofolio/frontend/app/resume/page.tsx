import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireConsentedUser } from "@/lib/auth";
import { ResumeWorkspace } from "./resume-workspace";

export default function ResumePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col p-6 py-12">
      <Link href="/dashboard" className="text-sm text-zinc-600 underline dark:text-zinc-400">
        Back to dashboard
      </Link>
      <h1 className="mt-4 text-3xl font-semibold">Upload your resume</h1>
      <p className="mt-3 text-zinc-600 dark:text-zinc-400">
        We read the text from your PDF to find the skills you claim. Upload a text-based PDF, not a
        scanned image.
      </p>
      <Suspense fallback={<p className="mt-8">Loading...</p>}>
        <CandidateGate />
      </Suspense>
    </main>
  );
}

// Reads the session (request data), so it sits behind <Suspense>.
// Candidates without consent go to /consent; admins don't upload resumes.
async function CandidateGate() {
  const user = await requireConsentedUser();
  if (user.role !== "candidate") redirect("/dashboard");
  return <ResumeWorkspace />;
}
