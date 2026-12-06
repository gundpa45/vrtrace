import { z } from "zod";

export const spanSchema = z.object({
  // identity
  id: z.string(),
  runId: z.string(),
  parentId: z.string().optional(), // top-level spans have no parent

  // what was called
  kind: z.enum(["model", "tool"]),
  provider: z.string(), // e.g. "claude", "groq"
  model: z.string(), // which model, to be precise

  // the actual data sent and received
  input: z.unknown(),
  output: z.unknown(),

  // measurements
  startAt: z.number(),
  endAt: z.number(),
  inputToken: z.number(),
  outputToken: z.number(),
  costUSD: z.number(),

  // status
  status: z.enum(["success", "error"]),
  error: z.string().optional(),
});

export type Span = z.infer<typeof spanSchema>;