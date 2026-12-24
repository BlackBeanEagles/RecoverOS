import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import { copyFileSync, mkdirSync } from "node:fs";

// Only the Next export and customer chat are public. Private runtime files
// are traced into the Node function by the root vercel.json.
copyFileSync("customer.html", "out/chat.html");
mkdirSync("model", { recursive: true });
for (const name of [
  "tokenizer.json",
  "tokenizer_config.json",
  "vectors.json",
  "model_quantized.onnx",
]) {
  copyFileSync("storage/minilm/" + name, "model/" + name);
}
for (const name of ["ort.wasm.bundle.min.mjs", "ort-wasm-simd-threaded.wasm"]) {
  copyFileSync("node_modules/onnxruntime-web/dist/" + name, "model/" + name);
}

await build({
  entryPoints: ["cloud.ts"],
  outfile: "model/handler.mjs",
  platform: "node",
  target: "node24",
  format: "esm",
  bundle: true,
  banner: {
    js: "import { createRequire } from 'node:module'; const require=createRequire(import.meta.url);process.env.RECOVER_CLOUD=String(1);",
  },
});
// The private submission deployment includes a manual, disposable-tenant smoke test.
if (
  process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "submission"
) {
  copyFileSync("submission-check.html", "out/submission-check.html");
}
// Exercise authentication and storage with an isolated transport and Blob fixture.
if (process.env.VERCEL_ENV === "preview") {
  for (const file of ["exception-test.ts", "cloud-test.mjs"]) {
    execFileSync(process.execPath, [file], {
      stdio: "inherit",
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        TEMP: process.env.TEMP,
        TMP: process.env.TMP,
      },
    });
  }
}
