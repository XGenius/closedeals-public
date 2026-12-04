/**
 * Text hygiene for strings that came from outside: normalise newlines, drop
 * invisible control characters, redact credential-shaped substrings, and cap
 * the length.
 */

const SECRET_PATTERNS: Array<{ label: string; re: RegExp }> = [
  { label: "openai-key", re: /\bsk-(?:proj-|ant-|svcacct-)?[A-Za-z0-9_*.\-]{8,}/g },
  { label: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,})/g },
  { label: "slack-token", re: /\bxox[baprse]-[A-Za-z0-9-]{10,}/g },
  { label: "stripe-key", re: /\b(?:[rs]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{16,})/g },
  { label: "supabase-key", re: /\b(?:sb_(?:secret|publishable)_[A-Za-z0-9_\-]{16,}|sbp_[a-f0-9]{40})\b/g },
  { label: "resend-key", re: /\bre_[A-Za-z0-9_\-]{16,}/g },
  { label: "aws-key-id", re: /\bAKIA[0-9A-Z]{16}\b/g },
  { label: "google-key", re: /\bAIza[0-9A-Za-z_\-]{35}\b/g },
  { label: "jwt", re: /\beyJ[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}\.[A-Za-z0-9_\-]{8,}/g },
  { label: "private-key", re: /-----BEGIN[A-Z ]*PRIVATE KEY-----[\s\S]*?-----END[A-Z ]*PRIVATE KEY-----/g },
];

const BEARER_RE = /\b(Bearer|Basic|Token)\s+([A-Za-z0-9._~+/=\-]{16,})/gi;

const ASSIGNMENT_RE =
  /\b(api[_-]?key|apikey|access[_-]?token|refresh[_-]?token|client[_-]?secret|secret|password|passwd|pwd|auth[_-]?token)\b(["']?\s*[:=]\s*["']?)([^\s"',;)}\]]{8,})/gi;

/** Replace credential-shaped substrings with `[redacted:<label>]`. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const { label, re } of SECRET_PATTERNS) {
    out = out.replace(re, `[redacted:${label}]`);
  }
  out = out.replace(BEARER_RE, (_m, scheme: string) => `${scheme} [redacted:auth-header]`);
  out = out.replace(
    ASSIGNMENT_RE,
    (_m, key: string, sep: string) => `${key}${sep}[redacted:secret]`,
  );
  return out;
}

const INVISIBLE_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/** Sanitize one free-text field and hard-cap its length. */
export function sanitizeField(raw: string, maxLength: number): string {
  const normalized = raw.replace(/\r\n?/g, "\n").replace(INVISIBLE_RE, "");
  const collapsed = redactSecrets(normalized).replace(/\n{4,}/g, "\n\n\n").trim();
  return collapsed.length > maxLength
    ? `${collapsed.slice(0, maxLength)}\n\n[truncated: field exceeded ${maxLength} characters]`
    : collapsed;
}
