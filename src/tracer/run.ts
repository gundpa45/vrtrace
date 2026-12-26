import {z} from "zod"


export const runSchema = z.object({
  id: z.string(),
  project: z.string().optional(),
  userId: z.string().optional(),
  startAt: z.number(),
  endAt: z.number().optional(),
  status: z.enum(["success", "error", "running"]),
  totalCostUSD: z.number(),
});

export type Run = z.infer<typeof runSchema>;