import { z } from "zod";

/**
 * Elysia splits every query value on commas (`a,b` → `["a", "b"]`) and turns
 * repeated keys into arrays. These schemas accept both shapes and validate the
 * normalized value, so handlers always get the type they declare.
 */
const raw = z.union([z.string(), z.array(z.string())]);

function toList(value: string | string[]): string[] {
	const parts = [value].flat().flatMap((part) => part.split(","));
	return [...new Set(parts.map((part) => part.trim()).filter(Boolean))];
}

/** Free text (search): a comma typed by the user is kept. */
export function textQuery(maxLength = 100) {
	return raw
		.transform((value) => [value].flat().join(","))
		.pipe(z.string().trim().max(maxLength))
		.optional();
}

/** Repeated values as CSV (`status=active,inactive`), each one from `values`. */
export function csvEnumQuery<const T extends string>(
	values: readonly [T, ...T[]],
) {
	return raw
		.transform(toList)
		.pipe(z.array(z.enum(values)))
		.optional()
		.describe(`Comma-separated: ${values.join(", ")}`);
}

/** Comma-separated ids (`networkId=a,b`). */
export const csvUuidQuery = raw
	.transform(toList)
	.pipe(z.array(z.uuid()))
	.optional()
	.describe("Comma-separated ids");
