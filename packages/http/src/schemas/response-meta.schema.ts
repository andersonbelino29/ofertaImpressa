import { z } from "zod";

export const responseMetaSchema = z
	.object({
		requestId: z.string(),
		traceId: z.string().optional(),
	})
	.meta({ id: "ResponseMeta" });

export type ResponseMeta = z.infer<typeof responseMetaSchema>;
