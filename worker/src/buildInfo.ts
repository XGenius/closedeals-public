// Build-time commit stamp, surfaced at GET /api/health as `sha`.
//
// This file is REGENERATED during a Cloudflare deploy by
// worker/scripts/gen-build-info.mjs (wired via worker/wrangler.toml `[build]`),
// which writes the deploying commit. In Cloudflare Workers Builds that comes from
// WORKERS_CI_COMMIT_SHA; the GitHub Actions deploy (.github/workflows/deploy.yml,
// `npx wrangler deploy`) falls back to `git rev-parse HEAD`, which is the merge
// commit on main there. Outside any deploy (local dev, CI typecheck) neither is
// available, so the generator writes "dev", identical to this committed default.
// That is deliberate: the generator is a no-op locally, so it never leaves an
// uncommitted diff, while a production deploy stamps the real commit.
//
// The Prod Health Gate (.github/workflows/prod-health.yml) reads this value at
// GET /api/health to confirm production is serving THIS commit before asserting
// the smoke matrix, so it never tests a stale build mid-rollout and never rolls
// back a deploy that was already superseded.
export const BUILD_SHA = "dev";
