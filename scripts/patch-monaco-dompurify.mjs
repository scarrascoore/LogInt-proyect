import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const EXPECTED_MONACO_VERSION = "0.55.1";
const EXPECTED_DOMPURIFY_VERSION = "3.5.1";

const monacoPackagePath = new URL(
  "../node_modules/monaco-editor/package.json",
  import.meta.url
);

const monacoDomPurifyPath = new URL(
  "../node_modules/monaco-editor/esm/vs/base/browser/dompurify/dompurify.js",
  import.meta.url
);

const replacement = [
  "// Temporary security patch for Monaco Editor.",
  "// https://github.com/microsoft/monaco-editor/issues/5517",
  'export { default } from "dompurify";',
  "",
].join("\n");

async function patchMonacoDomPurify() {
  console.log("[Security] Verificando Monaco Editor...");

  const monacoPackage = JSON.parse(
    await readFile(monacoPackagePath, "utf8")
  );

  if (monacoPackage.version !== EXPECTED_MONACO_VERSION) {
    throw new Error(
      `Versión inesperada de Monaco: ${monacoPackage.version}. ` +
      "Revisa el parche de seguridad antes de continuar."
    );
  }

  const requireFromMonaco = createRequire(
    fileURLToPath(monacoDomPurifyPath)
  );

  const dompurify = requireFromMonaco("dompurify");

  if (dompurify.version !== EXPECTED_DOMPURIFY_VERSION) {
    throw new Error(
      `Versión inesperada de DOMPurify: ${dompurify.version}`
    );
  }

  const originalContent = await readFile(
    monacoDomPurifyPath,
    "utf8"
  );

  if (originalContent === replacement) {
    console.log("[Security] El parche ya está aplicado.");
    return;
  }

  if (!originalContent.includes("DOMPurify")) {
    throw new Error(
      "El archivo interno de Monaco no tiene el contenido esperado."
    );
  }

  await writeFile(
    monacoDomPurifyPath,
    replacement,
    "utf8"
  );

  console.log("[Security] Parche aplicado correctamente.");
  console.log(`[Security] Monaco: ${monacoPackage.version}`);
  console.log(`[Security] DOMPurify: ${dompurify.version}`);
}

patchMonacoDomPurify().catch((error) => {
  console.error("[Security] No se pudo aplicar el parche:", error);
  process.exitCode = 1;
});