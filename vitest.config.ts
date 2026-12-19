import path from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { setupFiles: ["./vitest.setup.ts"], exclude: [...configDefaults.exclude, "e2e/**"] }, // e2e/ holds Playwright specs, run with `npm run e2e`
});
