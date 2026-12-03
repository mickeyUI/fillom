import { defineConfig } from "vite";
import { resolve } from "path";

/**
 * Dedicated Vite config to bundle the content script as a self-contained IIFE.
 * Chrome MV3 content_scripts cannot load ES module chunks without web_accessible_resources,
 * so bundling into a single content.js file avoids runtime import errors.
 */
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, "src/content/index.ts"),
      name: "FillomContent",
      formats: ["iife"],
      fileName: () => "content.js",
    },
    rollupOptions: {
      output: {
        extend: true,
      },
    },
  },
});
