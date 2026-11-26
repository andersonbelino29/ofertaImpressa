import { z } from "zod";
import { dataEnvelope } from "../schemas/envelopes";

export const checkResultSchema = z.object({
	status: z.enum(["ok", "error"]),
	latencyMs: z.number(),
	error: z.string().optional(),
});

export const livenessSchema = dataEnvelope(
	z.object({
		status: z.literal("ok"),
		service: z.string(),
		version: z.string(),
		uptimeSeconds: z.number(),
	}),
);

export const readinessSchema = dataEnvelope(
	z.object({
		status: z.enum(["ok", "degraded"]),
		checks: z.record(z.string(), checkResultSchema),
	}),
);

export type CheckResult = z.infer<typeof checkResultSchema>;
