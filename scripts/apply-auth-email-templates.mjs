#!/usr/bin/env node
/**
 * Pushes supabase/templates/*.html, their subject lines, and the link expiry
 * they promise into the project's GoTrue auth config.
 *
 * Supabase stores auth email templates in the hosted auth service, not in this
 * repo, so the dashboard is normally the only copy. That makes them easy to
 * silently regress and impossible to review. The HTML files next to this script
 * are the source of truth; this pushes them.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=... node scripts/apply-auth-email-templates.mjs [--dry-run]
 *
 * The access token is a Supabase Management API personal access token
 * (https://supabase.com/dashboard/account/tokens), not a project API key.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PROJECT_REF = process.env.SUPABASE_PROJECT_REF ?? "";
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const DRY_RUN = process.argv.includes("--dry-run");

const templatesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "templates");

/**
 * Both templates tell the recipient the link expires in 24 hours, so this
 * script owns that number rather than trusting the dashboard to agree with the
 * copy. It was set to 3600 once, which meant every confirmation link died an
 * hour after send while the email still claimed a day.
 */
const LINK_EXPIRY_SECONDS = 86400;

/**
 * Config keys come from the Management API auth config schema. Subjects live
 * beside the bodies because a template and its subject line are one artifact.
 */
const TEMPLATES = [
  {
    file: "confirmation.html",
    contentKey: "mailer_templates_confirmation_content",
    subjectKey: "mailer_subjects_confirmation",
    subject: "Confirm your CloseDeals email address",
  },
  {
    file: "recovery.html",
    contentKey: "mailer_templates_recovery_content",
    subjectKey: "mailer_subjects_recovery",
    subject: "Reset your CloseDeals password",
  },
];

if (!ACCESS_TOKEN) {
  console.error("SUPABASE_ACCESS_TOKEN is required.");
  process.exit(1);
}

const payload = { mailer_otp_exp: LINK_EXPIRY_SECONDS };
for (const template of TEMPLATES) {
  const html = readFileSync(join(templatesDir, template.file), "utf8");
  payload[template.contentKey] = html;
  payload[template.subjectKey] = template.subject;
  console.log(`${template.file}: ${html.length} bytes -> ${template.contentKey}`);
}
console.log(`mailer_otp_exp -> ${LINK_EXPIRY_SECONDS}s`);

if (DRY_RUN) {
  console.log("\n--dry-run, nothing sent.");
  process.exit(0);
}

const endpoint = `https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`;
const res = await fetch(endpoint, {
  method: "PATCH",
  headers: {
    Authorization: `Bearer ${ACCESS_TOKEN}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(payload),
});

if (!res.ok) {
  console.error(`PATCH failed: HTTP ${res.status}`);
  console.error(await res.text());
  process.exit(1);
}

const verify = await (
  await fetch(endpoint, { headers: { Authorization: `Bearer ${ACCESS_TOKEN}` } })
).json();

let drifted = false;
for (const template of TEMPLATES) {
  const expected = payload[template.contentKey];
  const matches = verify[template.contentKey] === expected;
  if (!matches) drifted = true;
  console.log(`${template.file}: ${matches ? "applied" : "MISMATCH after write"}`);
}

if (verify.mailer_otp_exp !== LINK_EXPIRY_SECONDS) {
  drifted = true;
  console.log(`mailer_otp_exp: MISMATCH after write (read back ${verify.mailer_otp_exp}s)`);
} else {
  console.log("mailer_otp_exp: applied");
}

if (drifted) {
  console.error("\nAt least one template did not read back as written.");
  process.exit(1);
}

console.log("\nAll templates applied and verified.");
