import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Page tests render TSX server components; use the automatic JSX runtime
  // (same runtime Next.js uses) so test files do not need `import React`.
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
