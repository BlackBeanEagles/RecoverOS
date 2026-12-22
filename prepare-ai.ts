import { embed, phrases } from "./semantic.ts";
import { writeFileSync } from "node:fs";
const vectors: Record<string, unknown[]> = {};
for (const [group, p] of Object.entries(phrases)) {
  vectors[group] = [];
  for (const [key, examples] of Object.entries(p)) {
    for (const text of examples)
      vectors[group].push({
        key,
        vector: (await embed(text)).map((x) => +x.toFixed(6)),
      });
  }
}
writeFileSync("storage/minilm/vectors.json", JSON.stringify(vectors));
console.log("Prepared multilingual intent prototypes");
