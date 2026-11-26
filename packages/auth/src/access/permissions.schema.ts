import { z } from "zod";

/** Zod/OpenAPI shape of `Permissions`: `{ member: ["read"], apiKey: ["create"] }`. */
export const permissionsSchema = z
	.record(z.string(), z.array(z.string()))
	.meta({ id: "Permissions" });
