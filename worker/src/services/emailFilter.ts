/**
 * Email filter heuristics.
 *
 * Pure helpers for classifying senders and subjects during email import.
 * Used by import and company tools to skip no-reply/automated/transactional
 * mail before creating contacts or companies.
 */

const FREEMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.ca",
  "ymail.com",
  "rocketmail.com",
  "outlook.com",
  "hotmail.com",
  "hotmail.co.uk",
  "live.com",
  "msn.com",
  "aol.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "protonmail.com",
  "proton.me",
  "pm.me",
  "tutanota.com",
  "tutanota.de",
  "fastmail.com",
  "fastmail.fm",
  "zoho.com",
  "gmx.com",
  "gmx.de",
  "mail.com",
  "yandex.com",
  "yandex.ru",
]);

export function isFreemailDomain(domain: string): boolean {
  if (!domain) return false;
  return FREEMAIL_DOMAINS.has(domain.toLowerCase());
}

/**
 * Returns true when the email looks automated/transactional and should be
 * skipped during contact import.
 */
export function isAutoFilteredEmail(fromEmail: string, subject: string): boolean {
  const lower = (fromEmail || "").toLowerCase();
  const subj = (subject || "").toLowerCase();

  const noReplyPatterns = [
    "no-reply@",
    "noreply@",
    "donotreply@",
    "do-not-reply@",
    "notifications@",
    "notification@",
    "alerts@",
    "alert@",
    "updates@",
    "newsletter@",
    "digest@",
    "marketing@",
    "billing@",
    "receipts@",
    "invoice@",
    "invoices@",
    "support@",
    "hello@",
    "info@",
    "contact@",
  ];
  if (noReplyPatterns.some((p) => lower.startsWith(p) || lower.includes(p))) {
    return true;
  }

  const subjectPatterns = [
    "unsubscribe",
    "your receipt",
    "order confirmation",
    "invoice ",
    "payment received",
    "weekly digest",
    "monthly newsletter",
    "password reset",
    "verify your email",
    "shipping update",
    "tracking number",
  ];
  return subjectPatterns.some((p) => subj.includes(p));
}
