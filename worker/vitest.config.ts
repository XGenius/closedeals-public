import { defineConfig } from "vitest/config";

// The worker runs on the V8/Workers runtime in production, but every unit in
// this suite is either pure logic (JWT minting, scope resolution) or talks to a
// mocked Supabase client, so the default Node environment is sufficient and
// keeps the harness dependency-light. Integration against the real Workers
// runtime is out of scope for these units.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globals: false,
  },
});
