import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Pages sit at different depths, so paths start from the top. Change this to serve the site from a subfolder.
  base: "/",
  appType: "mpa",
  build: {
    rolldownOptions: {
      input: ["index.html", "flags/index.html", "capitals/index.html", "countries/index.html"],
      // update.ts looks for this name to notice new versions.
      output: { entryFileNames: "assets/index-[hash].js", chunkFileNames: "assets/index-[hash].js" }
    }
  },
  test: { include: ["test/**/*.test.ts"] }
});
