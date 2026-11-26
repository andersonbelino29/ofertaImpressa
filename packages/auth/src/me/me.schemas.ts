import { z } from "zod";
import { permissionsSchema } from "../access/permissions.schema";

export const meUserSchema = z
	.object({
		id: z.string(),
		name: z.string(),
		email: z.string(),
		image: z.string().nullable(),
	})
	.meta({ id: "MeUser" });

export const meSchema = z
	.object({
		kind: z.enum(["user", "apiKey"]),
		organizationId: z.string(),
		role: z.string().optional(),
		permissions: permissionsSchema,
		userId: z.string().optional(),
		apiKeyId: z.string().optional(),
		user: meUserSchema.nullable().describe("Null for organization API keys"),
	})
	.meta({ id: "Me" });

export type MeUser = z.infer<typeof meUserSchema>;
