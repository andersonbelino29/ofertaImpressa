import type { TextModel } from "@offer-hub/ai";
import { statusOf } from "@offer-hub/ai";
import { z } from "zod";

export const integrationsStatusSchema = z
	.object({
		ai: z.object({
			configured: z
				.boolean()
				.describe(
					"A provider key is set on the server (does not prove credit or access)",
				),
			provider: z.string().describe("`gemini`, or `none` when not configured"),
			model: z
				.string()
				.nullable()
				.describe("Model in use; `null` while chosen automatically"),
		}),
		erpImport: z
			.literal("files")
			.describe("Offers come from PDF/spreadsheet files; no ERP sync yet"),
		messaging: z
			.literal("simulated")
			.describe("Messages stay in the system; no external delivery channel"),
	})
	.meta({ id: "IntegrationsStatus" });

export type IntegrationsStatus = z.infer<typeof integrationsStatusSchema>;

export function integrationsStatus(ai: TextModel): IntegrationsStatus {
	return { ai: statusOf(ai), erpImport: "files", messaging: "simulated" };
}
