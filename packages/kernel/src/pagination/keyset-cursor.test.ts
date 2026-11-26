import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { DomainError } from "../errors/domain-error";
import { decodeCursor, encodeCursor } from "./cursor";
import { decodeKeyset, encodeKeyset, sortKey } from "./keyset-cursor";

const ID = "0190a000-0000-7000-8000-000000000001";

describe("cursor", () => {
	it("round-trips any JSON value", () => {
		const cursor = encodeCursor({ a: [1, "x"] });
		expect(
			decodeCursor(cursor, z.object({ a: z.tuple([z.number(), z.string()]) })),
		).toEqual({
			a: [1, "x"],
		});
	});

	it("is an invalid_input on the cursor field when tampered", () => {
		try {
			decodeCursor("not-base64-json", z.object({}));
			throw new Error("expected a failure");
		} catch (error) {
			expect(error).toBeInstanceOf(DomainError);
			expect((error as DomainError).status).toBe(400);
			expect((error as DomainError).errors?.[0]?.path).toBe("cursor");
		}
	});
});

describe("keyset cursor", () => {
	it("round-trips sort, value and id", () => {
		const cursor = encodeKeyset({ sort: "code:asc", value: "L001", id: ID });
		expect(decodeKeyset(cursor, "code:asc")).toEqual({
			sort: "code:asc",
			value: "L001",
			id: ID,
		});
	});

	it("rejects a cursor made for another sort", () => {
		const cursor = encodeKeyset({ sort: "code:asc", value: "L001", id: ID });
		expect(() => decodeKeyset(cursor, "name:asc")).toThrow("another sort");
	});

	it("rejects a tampered cursor", () => {
		expect(() => decodeKeyset("bm9wZQ", "code:asc")).toThrow("Invalid cursor");
	});

	it("builds the sort key", () => {
		expect(sortKey({ field: "city", direction: "desc" })).toBe("city:desc");
	});
});
