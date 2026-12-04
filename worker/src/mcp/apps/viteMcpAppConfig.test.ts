// Guard for the deploy-environment invariant this config carries:
// CI's build-and-test job always has ROOT node_modules present, so it can
// never reproduce the deploy job's environment (worker-only npm ci) where
// Vite's PostCSS config-file discovery finds the root postcss.config.js and
// dies on the missing tailwindcss module. This test asserts the inline
// css.postcss object that bypasses discovery stays in place, so removing it
// fails CI instead of only failing `wrangler deploy` in production.
import { describe, expect, it } from "vitest";

import config from "../../../vite.mcp-app.config";

describe("mcp-app vite config", () => {
  it("pins an inline empty-plugin PostCSS config so file discovery never runs", () => {
    const postcss = (config as { css?: { postcss?: unknown } }).css?.postcss;
    expect(postcss).toBeTypeOf("object");
    expect((postcss as { plugins?: unknown[] }).plugins).toEqual([]);
  });
});
