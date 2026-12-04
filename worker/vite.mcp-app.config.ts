import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [viteSingleFile()],
  // Explicit inline PostCSS config, deliberately empty: without it Vite
  // walks up from worker/ and discovers the repo root's postcss.config.js,
  // which loads tailwindcss from ROOT node_modules. The deploy job installs
  // only worker/ deps, so that discovery broke every `wrangler deploy` with
  // "Cannot find module 'tailwindcss'". The dashboard css uses no Tailwind,
  // so an empty plugin list is the correct build, not a workaround. Note:
  // while this inline object is present, a future worker-local
  // postcss.config.* would also be ignored; wire its plugins in here
  // instead. Guarded by src/mcp/apps/viteMcpAppConfig.test.ts.
  css: { postcss: { plugins: [] } },
  build: {
    modulePreload: false,
    emptyOutDir: true,
    outDir: "tmp/mcp-app",
    rollupOptions: {
      input: "src/mcp/apps/view/pipeline-dashboard.html",
    },
  },
});
