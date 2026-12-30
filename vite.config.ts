import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const CHARSET = '<meta charset="utf-8" />';
const POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self'", "font-src 'self'",
  "connect-src 'self'", "manifest-src 'self'", "base-uri 'none'", "form-action 'none'"
].join("; ");

/** Lets pages load only the site's own files. Left out of development, where Vite adds inline scripts. */
const contentPolicy: Plugin = {
  name: "content-policy",
  apply: "build",
  transformIndexHtml(html, { path }) {
    if (!html.includes(CHARSET)) throw new Error(`${path} needs ${CHARSET} for the content policy to follow`);
    return html.replace(CHARSET, `${CHARSET}\n    <meta http-equiv="Content-Security-Policy" content="${POLICY}" />`);
  }
};

export default defineConfig({
  plugins: [react(), contentPolicy],
  // Pages sit at different depths, so paths start from the top. Change this to serve the site from a subfolder.
  base: "/",
  appType: "mpa",
  build: {
    // Small files would otherwise become data: addresses, which the content policy blocks.
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: ["index.html", "flags/index.html", "capitals/index.html", "countries/index.html"],
      // update.ts looks for this name to notice new versions.
      output: { entryFileNames: "assets/index-[hash].js", chunkFileNames: "assets/index-[hash].js" }
    }
  },
  test: { include: ["test/**/*.test.ts"] }
});
