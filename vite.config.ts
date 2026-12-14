import { defineConfig, type Plugin } from "vite";
import { copyFile } from "node:fs/promises";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const thirdPartyNoticesPlugin: Plugin = {
  name: "logint-third-party-notices",
  apply: "build",
  async writeBundle(outputOptions) {
    const outputDirectory = outputOptions.dir ?? "dist";
    await copyFile(
      fileURLToPath(new URL("./THIRD-PARTY-NOTICES.txt", import.meta.url)),
      resolve(outputDirectory, "THIRD-PARTY-NOTICES.txt")
    );
  },
};

export default defineConfig({
  plugins: [react(), thirdPartyNoticesPlugin],

  resolve: {
    alias: [
      {
        find: /^monaco-editor$/,
        replacement: fileURLToPath(
          new URL(
            "./node_modules/monaco-editor/esm/vs/editor/edcore.main.js",
            import.meta.url
          )
        ),
      },
    ],
  },

  build: {
    minify: true,
    sourcemap: false,
    reportCompressedSize: true,

    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: "monaco-vendor",
              test: /node_modules[\\/](monaco-editor|@monaco-editor|dompurify)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});