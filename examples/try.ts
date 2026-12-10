import { MemoryStorage } from "../src/storage/memory.js";
import { createTracer } from "../src/tracer/tracer.js";
import { createGroqProvider } from "../src/provider/groq.js";
import { withResilience } from "../src/resilience/resilience.js";

const storage = new MemoryStorage();
const tracer = createTracer(storage);

const groq = withResilience(createGroqProvider(process.env.GROQ_API_KEY!), {
  timeoutMs: 15_000,
  retry: { maxAttempts: 3 },
});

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