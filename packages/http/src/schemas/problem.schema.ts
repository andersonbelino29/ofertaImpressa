import { z } from "zod";

export const fieldErrorSchema = z
	.object({
		path: z.string(),
		message: z.string(),
		code: z
			.string()
			.optional()
			.describe("Stable reason for the UI to translate, e.g. `taken`"),
	})
	.meta({ id: "FieldError" });

export const problemSchema = z
	.object({
		type: z.string(),
		code: z.string(),
		title: z.string(),
		status: z.number().int(),
		fix: z.string().optional(),
		details: z.record(z.string(), z.unknown()).optional(),
		errors: z.array(fieldErrorSchema).optional(),
		requestId: z.string(),
		traceId: z.string().optional(),
	})
	.meta({ id: "Problem" });

export type FieldError = z.infer<typeof fieldErrorSchema>;
export type Problem = z.infer<typeof problemSchema>;
