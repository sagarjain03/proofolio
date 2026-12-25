// Removes personal details from resume text before it is sent to an AI provider.

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu;
const URL_RE = /(?:\bhttps?:\/\/|\bwww\.)[^\s,;)>\]]+|\b(?:linkedin\.com|github\.com)\/[^\s,;)>\]]*/giu;
// Candidate phone: optional +, optional (, digits with spaces/dashes/dots/brackets, ending in a digit.
const PHONE_CANDIDATE = /\+?\(?\d[\d\s().-]{7,}\d/g;

function looksLikePhone(match: string): boolean {
  const digits = match.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return false;
  // A run of years like "2018-2019 2020" is not a phone number.
  const groups = match.split(/[^\d]+/).filter(Boolean);
  const allYears = groups.every((g) => /^(19|20)\d{2}$/.test(g));
  return !allYears;
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export class RedactionError extends Error {}

export function redactPersonalInfo(text: string, candidateName: string): string {
  let out = text.replace(EMAIL, "[email]").replace(URL_RE, "[link]");
  out = out.replace(PHONE_CANDIDATE, (m) => (looksLikePhone(m) ? "[phone]" : m));

  // Every name part with 2+ letters, as a whole word, any case.
  const parts = candidateName
    .split(/[\s.'-]+/)
    .map((p) => p.trim())
    .filter((p) => p.replace(/[^\p{L}]/gu, "").length >= 2);
  for (const part of new Set(parts.map((p) => p.toLowerCase()))) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(part)}(?![\\p{L}\\p{N}])`, "giu");
    out = out.replace(re, "[name]");
  }

  // Safety net: never send text that still has an email or phone number.
  if (new RegExp(EMAIL.source, "iu").test(out) || [...out.matchAll(PHONE_CANDIDATE)].some((m) => looksLikePhone(m[0]))) {
    throw new RedactionError("Personal details could not be fully removed from the resume text.");
  }
  return out;
}
