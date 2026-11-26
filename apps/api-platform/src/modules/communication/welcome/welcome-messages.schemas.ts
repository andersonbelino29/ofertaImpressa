import type { WelcomeMessageView } from "@offer-hub/communication";
import { z } from "zod";

export const storeParamsSchema = z.object({ storeId: z.uuid() });

export const welcomeMessageSchema = z
	.object({
		storeId: z.uuid(),
		body: z.string(),
		isDefault: z.boolean().describe("true = nothing saved yet, default text"),
		updatedAt: z.iso.datetime().nullable(),
	})
	.meta({ id: "WelcomeMessage" });

export function toWelcomeResponse(
	view: WelcomeMessageView,
): z.infer<typeof welcomeMessageSchema> {
	return {
		storeId: view.storeId,
		body: view.body,
		isDefault: view.isDefault,
		updatedAt: view.updatedAt ? view.updatedAt.toISOString() : null,
	};
}
