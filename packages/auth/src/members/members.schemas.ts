import { pageQuerySchema } from "@offer-hub/http";
import { z } from "zod";

export const memberSchema = z
	.object({
		id: z.string(),
		role: z.string(),
		createdAt: z.string(),
		user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
	})
	.meta({ id: "Member" });

/** Sort key of the members list: (createdAt ISO, id) — stable and unique. */
export const memberCursorSchema = z.tuple([z.iso.datetime(), z.uuid()]);

export type Member = z.infer<typeof memberSchema>;
export type MemberCursor = z.infer<typeof memberCursorSchema>;

export const membersQuerySchema = pageQuerySchema.extend({
	search: z
		.string()
		.trim()
		.max(100)
		.optional()
		.describe("Matches the member's name or e-mail (case-insensitive)"),
});
