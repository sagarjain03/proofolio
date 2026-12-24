import { STATUS_LABEL, type ProofStatus } from "./sample-data";

const STYLES: Record<ProofStatus, string> = {
  verified: "bg-verified text-paper",
  unclear: "bg-unclear text-paper",
  missing: "bg-missing text-paper",
};

export function StatusIcon({ status, className = "size-3.5" }: { status: ProofStatus; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      {status === "verified" && <path d="M3 8.5l3.2 3L13 4.5" />}
      {status === "unclear" && (
        <>
          <path d="M5.5 5.8a2.6 2.6 0 115 .9c-.6.9-2.5 1.4-2.5 2.9" />
          <path d="M8 12.6v.1" />
        </>
      )}
      {status === "missing" && <path d="M4 4l8 8M12 4l-8 8" />}
    </svg>
  );
}

export function StatusBadge({ status }: { status: ProofStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${STYLES[status]}`}>
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </span>
  );
}
