import "dotenv/config";
import { MemoryStorage } from "../src/storage/memory.js";
import { createTracer } from "../src/tracer/tracer.js";
import { createGroqProvider } from "../src/provider/groq.js";
import process from "process";
// import process from "process";

const storage = new MemoryStorage();
const tracer = createTracer(storage);
const groq = createGroqProvider(process.env.GROQ_API_KEY!);

const run = await tracer.startRun();

const response = await tracer.traceModel(
  groq,
  { model: "openai/gpt-oss-120b", prompt: "Say hello in one sentence." },
  { runId: run.id },
);

await tracer.endRun(run.id);

console.log("answer:", response.text);
console.log("run:", await storage.getRun(run.id));
console.log("spans:", await storage.getSpans(run.id));