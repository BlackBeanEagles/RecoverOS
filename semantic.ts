import { Tokenizer } from "@huggingface/tokenizers";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type * as Runtime from "onnxruntime-web";
export const modelName = "Multilingual MiniLM";
const directory = process.env.RECOVER_CLOUD ? "model" : "storage/minilm";
const file = (name: string) => resolve(directory, name);
const runtime = (name: string) =>
  process.env.RECOVER_CLOUD
    ? file(name)
    : resolve("node_modules/onnxruntime-web/dist", name);
export const enabled = () =>
  process.env.SEMANTIC_AI === "1" && existsSync(file("model_quantized.onnx"));
let pending: ReturnType<typeof load> | undefined;
async function load() {
  const ort: typeof Runtime = await import(
    pathToFileURL(runtime("ort.wasm.bundle.min.mjs")).href
  );
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = readFileSync(
    runtime("ort-wasm-simd-threaded.wasm"),
  );
  const tokenizer = new Tokenizer(
    JSON.parse(readFileSync(file("tokenizer.json"), "utf8")),
    JSON.parse(readFileSync(file("tokenizer_config.json"), "utf8")),
  );
  const session = await ort.InferenceSession.create(
    readFileSync(file("model_quantized.onnx")),
  );
  return { session, ort, tokenizer };
}
export async function embed(input: string) {
  const { session, ort, tokenizer } = await (pending ??= load());
  const ids = tokenizer
    .encode(input.toLowerCase().slice(0, 380))
    .ids.slice(0, 96);
  const tensor = (values: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [
      1,
      values.length,
    ]);
  const out = await session.run({
    input_ids: tensor(ids),
    attention_mask: tensor(ids.map(() => 1)),
    token_type_ids: tensor(ids.map(() => 0)),
  });
  const vector = Array(384).fill(0) as number[];
  const seq = out.last_hidden_state.data as Float32Array;
  for (let i = 0; i < seq.length; i++) vector[i % 384] += seq[i];
  const norm = Math.hypot(...vector) || 1;
  return vector.map((v) => v / norm);
}
export const phrases = {
  chat: {
    human: [
      "Can I speak with a real person?",
      "I need help from your support team",
      "Connect me to a representative",
      "मुझे किसी से बात करनी है",
      "ஒருவரிடம் பேச வேண்டும்",
    ],
    delivery: [
      "Please try bringing my parcel again",
      "Can you come by tonight?",
      "I will be home tomorrow",
      "Can we arrange another delivery time?",
      "पार्सल फिर से भेज दो",
      "நாளை கொண்டு வாருங்கள்",
    ],
    address: [
      "I moved to a different house",
      "Please change where my package is going",
      "The location is incorrect",
      "मेरा पता बदल गया है",
      "வேறு இடத்திற்கு அனுப்புங்கள்",
    ],
    payment: [
      "Can I settle the amount digitally?",
      "How can I pay without cash?",
      "Send a payment link",
      "पैसे ऑनलाइन देने हैं",
      "ஆன்லைனில் பணம் கட்டலாமா",
    ],
    return: [
      "I want to send this package back",
      "I did not buy this",
      "Cancel the order",
      "मुझे ये सामान नहीं चाहिए",
      "பார்சல் வேண்டாம்",
    ],
    other: [
      "hello",
      "thank you",
      "yes",
      "no",
      "who are you?",
      "tell me the news",
      "what time is it?",
    ],
  },
  desk: {
    sla: [
      "Which deliveries need urgent attention?",
      "Who is close to missing the contact deadline?",
      "Show overdue shipments",
      "Which customers have waited too long?",
    ],
    address: [
      "Show unresolved address corrections",
      "Which destinations need fixing?",
      "Incorrect street or postal code",
    ],
    human: [
      "Which cases are waiting on an operator?",
      "Where should our team step in?",
      "How many need manual intervention?",
    ],
    cost: [
      "How much did we spend?",
      "What is the price of saving a shipment?",
      "Tell me our recovery expenses",
    ],
    yesterday: [
      "Compare the last two days",
      "Why did failures increase yesterday?",
      "Daily change in volume",
    ],
    rate: [
      "Which failure reason has the best rescue rate?",
      "What type of delivery issue has the most recoveries?",
      "How successful are we by reason?",
    ],
  },
};
type Prototype = { key: string; vector: number[] };
let prototypes: Record<string, Prototype[]> | undefined;
export async function classify(text: string, group: "desk" | "chat") {
  if (!enabled()) return;
  try {
    prototypes ??= JSON.parse(readFileSync(file("vectors.json"), "utf8"));
    const vector = await embed(
      text.replace(/\d+/g, " ").replace(/https?:\S+|\S+@\S+/g, " "),
    );
    const ranks = new Map<string, number>();
    for (const p of prototypes![group]) {
      const score = p.vector.reduce((t, x, i) => t + x * vector[i], 0);
      ranks.set(p.key, Math.max(ranks.get(p.key) ?? -1, score));
    }
    const [a, b] = [...ranks].sort((a, b) => b[1] - a[1]);
    return {
      intent: a[1] >= 0.42 && a[1] - b[1] >= 0.035 ? a[0] : "other",
      score: Math.round(a[1] * 1000) / 1000,
      engine: modelName,
    };
  } catch (e) {
    pending = undefined;
    console.warn(
      "Inference unavailable",
      e instanceof Error ? e.name : "model",
    );
    return;
  }
}
