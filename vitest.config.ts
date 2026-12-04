import { defineConfig } from "vitest/config";
import path from "path";

// Test config for the SPA (client/src). Deliberately separate from
// worker/vitest.config.ts: the two are different packages with different
// node_modules, and the Worker suite is invoked with its own working
// directory in CI.
//
// This file exists because the first client test in the repo was written
// without a runner that CI actually executes, which makes a test decorative.
// If you add a test outside client/src, extend `include` here AND confirm the
// "Test client (vitest)" step in .github/workflows/ci.yml still picks it up.
//
// Not defined in vite.config.ts even though vitest would read it, because that
// config sets `root: "client"` for the production bundle. Inheriting that root
// would silently reinterpret every path below relative to client/, which is
// the kind of thing that only shows up as a confusing "no test files found".
export default defineConfig({
  resolve: {
    // Mirrors the `paths` block in tsconfig.json. Kept in sync by hand: a
    // test that imports through an alias tsc resolves but vitest does not
    // fails at run time with an opaque module-not-found.
    alias: {
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
  test: {
    // Node, not jsdom. Every client unit worth testing here is pure logic or
    // storage access, and the storage tests install their own localStorage
    // stub, so jsdom would be a heavy dependency that buys nothing. Revisit
    // if a test needs real DOM rendering.
    environment: "node",
    include: ["client/src/**/*.test.ts", "client/src/**/*.test.tsx"],
    globals: false,
  },
});
