import { createHash } from "node:crypto";
import { writeFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
const target = "storage/minilm";
mkdirSync(target, { recursive: true });
const base =
  "https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/2c4055b12046f11709e9df2c122e59ffbdc2f900/";
for (const name of [
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/model_quantized.onnx",
]) {
  const dest = target + "/" + name.split("/").pop();
  if (!existsSync(dest)) {
    const r = await fetch(base + name, { signal: AbortSignal.timeout(100000) });
    if (!r.ok) throw Error("Model download HTTP " + r.status);
    writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  }
  if (
    name.endsWith("onnx") &&
    createHash("sha256").update(readFileSync(dest)).digest("hex") !==
      "66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc"
  )
    throw Error("Model validation failed");
}
console.log("MiniLM weights ready");
