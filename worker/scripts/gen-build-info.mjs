#!/usr/bin/env node
// Regenerate worker/src/buildInfo.ts with the deploying commit SHA.
//
// Wired into worker/wrangler.toml `[build].command`, so it runs at the start of
// every `wrangler deploy` (and `wrangler dev`). In a Cloudflare Workers Builds
// deploy, WORKERS_CI_COMMIT_SHA is set to the commit that triggered the build
// (https://developers.cloudflare.com/workers/configuration/previews/#available-preview-environment-variables),
// so we stamp it into the bundle wrangler is about to build.
//
// This repo also deploys the worker from GitHub Actions (.github/workflows/
// deploy.yml runs `npx wrangler deploy`). There WORKERS_CI_COMMIT_SHA is unset,
// so we fall back to `git rev-parse HEAD` (via execFileSync: args array, no
// shell, no injection surface). actions/checkout leaves HEAD at the deploying
// commit on main, so the stamp is correct on that path too. Last resort is
// "dev", byte-identical to the committed default.
//
// Tradeoff: a LOCAL `wrangler deploy`/`wrangler dev` now stamps the working
// commit into worker/src/buildInfo.ts (revertable with `git checkout`). GitHub
// CI typecheck never invokes wrangler, so the CI gates are unaffected.
//
// Idempotent: only writes when the content actually changes, so repeated
// invocations (e.g. wrangler dev watch) don't churn the file mtime.

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const workerRoot = resolve(here, "..");
const target = resolve(workerRoot, "src/buildInfo.ts");

function resolveSha() {
  const fromEnv = (process.env.WORKERS_CI_COMMIT_SHA || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const fromGit = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: workerRoot,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (fromGit) return fromGit;
  } catch {
    /* not a git checkout */
  }
  return "dev";
}

const sha = resolveSha();

const HEADER = `// Build-time commit stamp, surfaced at GET /api/health as \`sha\`.
//
// This file is REGENERATED during a Cloudflare deploy by
// worker/scripts/gen-build-info.mjs (wired via worker/wrangler.toml \`[build]\`),
// which writes the deploying commit. In Cloudflare Workers Builds that comes from
// WORKERS_CI_COMMIT_SHA; the GitHub Actions deploy (.github/workflows/deploy.yml,
// \`npx wrangler deploy\`) falls back to \`git rev-parse HEAD\`, which is the merge
// commit on main there. Outside any deploy (local dev, CI typecheck) neither is
// available, so the generator writes "dev", identical to this committed default.
// That is deliberate: the generator is a no-op locally, so it never leaves an
// uncommitted diff, while a production deploy stamps the real commit.
//
// The Prod Health Gate (.github/workflows/prod-health.yml) reads this value at
// GET /api/health to confirm production is serving THIS commit before asserting
// the smoke matrix, so it never tests a stale build mid-rollout and never rolls
// back a deploy that was already superseded.
export const BUILD_SHA = ${JSON.stringify(sha)};
`;

let current = "";
try {
  current = readFileSync(target, "utf8");
} catch {
  /* file may not exist yet */
}

if (current !== HEADER) {
  writeFileSync(target, HEADER);
  console.log(`[gen-build-info] wrote BUILD_SHA=${sha}`);
} else {
  console.log(`[gen-build-info] BUILD_SHA=${sha} unchanged`);
}
