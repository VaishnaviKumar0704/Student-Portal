import { z } from "zod";

export const routeIdSchema = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
export const paymentIdQuerySchema = z.object({ paymentId: routeIdSchema });
export const studentResultsQuerySchema = z.object({
  term: z.union([z.literal("all"), z.string().max(10).regex(/^\d+$/)]).optional(),
  programme: z.union([z.literal("all"), routeIdSchema]).optional(),
});
