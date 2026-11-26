import { z } from "zod";
import { pageMetaSchema } from "./page-meta.schema";
import { responseMetaSchema } from "./response-meta.schema";

export const dataEnvelope = <T extends z.ZodType>(data: T) =>
	z.object({ data, meta: responseMetaSchema });

export const listEnvelope = <T extends z.ZodType>(item: T) =>
	z.object({
		data: z.array(item),
		meta: responseMetaSchema.extend({ page: pageMetaSchema }),
	});
