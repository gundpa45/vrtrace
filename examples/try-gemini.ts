import "dotenv/config";
import { MemoryStorage } from "../src/storage/memory.js";
import { createTracer } from "../src/tracer/tracer.js";
import { createGeminiProvider } from "../src/provider/gemini.js";
import process from "process";

const storage = new MemoryStorage();
const tracer = createTracer(storage);
const gemini = createGeminiProvider(process.env.GEMINI_API_KEY!);

const run = await tracer.startRun();

const response = await tracer.traceModel(
  gemini,
  { model: "gemini-3.5-flash", prompt: "Say hello in one sentence." },
  { runId: run.id },
);

await tracer.endRun(run.id);

console.log("answer:", response.text);
console.log("run:", await storage.getRun(run.id));
console.log("spans:", await storage.getSpans(run.id));