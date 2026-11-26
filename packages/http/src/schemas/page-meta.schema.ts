import { z } from "zod";

export const pageMetaSchema = z
	.object({
		limit: z.number().int(),
		nextCursor: z.string().nullable(),
		hasMore: z.boolean(),
	})
	.meta({ id: "PageMeta" });

export type PageMeta = z.infer<typeof pageMetaSchema>;
