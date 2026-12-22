import { build } from "esbuild";
import {
  mkdirSync,
  copyFileSync,
  cpSync,
  writeFileSync,
  existsSync,
  readFileSync,
} from "node:fs";
mkdirSync("deploy/api", { recursive: true });
cpSync("out", "deploy/public", { recursive: true });
copyFileSync("customer.html", "deploy/public/chat.html");
copyFileSync("customer.html", "deploy/customer.html");
let files = ["customer.html"];
if (process.env.INCLUDE_PILOT === "1" && existsSync("data/ndr_events.jsonl")) {
  mkdirSync("deploy/data", { recursive: true });
  const safe = readFileSync("data/ndr_events.jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => {
      const {
        ndr_id,
        awb,
        brand,
        reason_code,
        attempt_no,
        attempted_at,
        payment_mode,
        customer,
        address,
      } = JSON.parse(line);
      return JSON.stringify({
        ndr_id,
        awb,
        brand,
        reason_code,
        attempt_no,
        attempted_at,
        payment_mode,
        customer: { preferred_language: customer.preferred_language },
        address: { city: address.city },
      });
    });
  writeFileSync("deploy/data/ndr_events.jsonl", safe.join("\n"));
  files.push("data/ndr_events.jsonl");
}
mkdirSync("deploy/model", { recursive: true });
for (const name of ["tokenizer.json", "tokenizer_config.json", "vectors.json"])
  copyFileSync("storage/minilm/" + name, "deploy/model/" + name);
for (const name of ["ort.wasm.bundle.min.mjs", "ort-wasm-simd-threaded.wasm"])
  copyFileSync(
    "node_modules/onnxruntime-web/dist/" + name,
    "deploy/model/" + name,
  );
copyFileSync("fetch-model.mjs", "deploy/fetch-model.mjs");
files.push("model/**");
await build({
  entryPoints: ["cloud.ts"],
  outfile: "deploy/api/index.mjs",
  platform: "node",
  target: "node24",
  format: "esm",
  bundle: true,
  banner: {
    js: "import { createRequire } from 'node:module'; const require=createRequire(import.meta.url);process.env.RECOVER_CLOUD=String(1);",
  },
  define: { "process.env.RECOVER_CLOUD": '"1"' },
  minify: false,
});
writeFileSync(
  "deploy/package.json",
  JSON.stringify({ private: true, type: "module", engines: { node: "24.x" } }),
);
writeFileSync(
  "deploy/vercel.json",
  JSON.stringify(
    {
      framework: null,
      cleanUrls: true,
      outputDirectory: "public",
      buildCommand: "node fetch-model.mjs",
      schedules: {
        "recoveros-poll": {
          path: "/api/tick",
          schedule: "*/15 * * * *",
          requestMethod: "GET",
        },
      },
      functions: {
        "api/index.mjs": {
          maxDuration: 120,
          includeFiles:
            files.length === 1 ? files[0] : "{" + files.join(",") + "}",
        },
      },
      rewrites: [
        { source: "/api/:path*", destination: "/api/index" },
        { source: "/hooks/:path*", destination: "/api/index" },
      ],
    },
    null,
    2,
  ),
);
