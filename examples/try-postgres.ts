import "dotenv/config";
import { PostgresStorage } from "../src/storage/postgres.js";
import { createTracer } from "../src/tracer/tracer.js";

const pooledUrl = process.env.DATABASE_URL;
const directUrl = process.env.DATABASE_URL_UNPOOLED;

if (!pooledUrl) {
  throw new Error("DATABASE_URL is required in .env");
}

const storage = new PostgresStorage(pooledUrl);

try {
  // Run schema creation over the direct (unpooled) connection when available.
  await storage.migrate(directUrl);

  const tracer = createTracer(storage, {
    pricing: {
      "demo/mock-model": { inputPerMillionUSD: 1, outputPerMillionUSD: 2 },
    },
  });

  const run = await tracer.startRun();
  await tracer.traceModel(
    {
      name: "demo",
      async call() {
        return { text: "Hello from Neon Postgres!", inputTokens: 100, outputTokens: 50 };
      },
    },
    { model: "mock-model", prompt: "Ping Neon" },
    { runId: run.id },
  );
  await tracer.endRun(run.id);

  console.log("run:", await storage.getRun(run.id));
  console.log("spans:", await storage.getSpans(run.id));
  console.log("recent runs:", await storage.listRuns({ limit: 5 }));
} finally {
  await storage.close();
}
