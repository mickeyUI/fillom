import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import { copyFileSync, mkdirSync, existsSync } from "fs";

/**
 * Copies manifest.json, generated icons, and the PDF.js worker into dist/
 * so the extension loads cleanly in Chrome without external CDN dependencies.
 */
function copyExtensionAssets() {
  return {
    name: "copy-extension-assets",
    closeBundle() {
      const distDir = resolve(__dirname, "dist");
      mkdirSync(distDir, { recursive: true });
      copyFileSync(
        resolve(__dirname, "src/manifest.json"),
        resolve(distDir, "manifest.json")
      );

      const pdfWorkerSrc = resolve(
        __dirname,
        "node_modules/pdfjs-dist/build/pdf.worker.min.mjs"
      );
      if (existsSync(pdfWorkerSrc)) {
        copyFileSync(pdfWorkerSrc, resolve(distDir, "pdf.worker.min.mjs"));
      }
    },
  };
}

export default defineConfig({
  envPrefix: ["VITE_", "GROQ_"],
  plugins: [react(), copyExtensionAssets()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "popup.html"),
        "service-worker": resolve(__dirname, "src/background/service-worker.ts"),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === "service-worker") {
            return "service-worker.js";
          }
          return "assets/[name]-[hash].js";
        },
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
