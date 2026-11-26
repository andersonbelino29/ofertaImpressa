import type { z } from "zod";
import { DomainError } from "../errors/domain-error";

/** Opaque list cursor: base64url of JSON. */
export function encodeCursor(value: unknown): string {
	return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function decodeCursor<T>(cursor: string, schema: z.ZodType<T>): T {
	try {
		const json = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
		return schema.parse(json);
	} catch {
		throw new DomainError("invalid_input", "Invalid cursor", {
			fix: "Use the `nextCursor` value returned by the previous page, unchanged.",
			errors: [{ path: "cursor", message: "Malformed or tampered cursor" }],
		});
	}
}
