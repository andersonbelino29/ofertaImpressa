import {
	pageMetaSchema,
	problemSchema,
	responseMetaSchema,
} from "@offer-hub/http/schemas";
import { z } from "zod";

export function sharedSchemas() {
	return {
		Problem: z.toJSONSchema(problemSchema),
		PageMeta: z.toJSONSchema(pageMetaSchema),
		ResponseMeta: z.toJSONSchema(responseMetaSchema),
	} as Record<string, object>;
}
