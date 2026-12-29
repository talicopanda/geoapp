import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Relative paths work both at a custom domain and under github.io/geoapp.
  base: "./",
  test: { include: ["test/**/*.test.ts"] }
});
