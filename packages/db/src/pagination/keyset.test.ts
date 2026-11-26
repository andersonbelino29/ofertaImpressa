import { describe, expect, it } from "bun:test";
import { encodeKeyset } from "@offer-hub/kernel";
import { stores } from "../schema/store-network";
import { escapeLike, keyset } from "./keyset";

const ID = "0190a000-0000-7000-8000-000000000001";
const rows = [1, 2, 3].map((n) => ({
	id: `${ID.slice(0, -1)}${n}`,
	code: `L${n}`,
}));

describe("keyset", () => {
	it("asks for one extra row and returns a cursor when there is more", () => {
		const k = keyset(
			{ field: "code", direction: "asc" },
			stores.slug,
			stores.id,
			{ limit: 2 },
		);
		expect(k.take).toBe(3);
		expect(k.where).toBeUndefined();
		const page = k.result(rows, (r) => r.code);
		expect(page.items).toHaveLength(2);
		expect(page.nextCursor).toBe(
			encodeKeyset({ sort: "code:asc", value: "L2", id: rows[1]?.id ?? "" }),
		);
	});

	it("has no cursor on the last page", () => {
		const k = keyset(
			{ field: "code", direction: "desc" },
			stores.slug,
			stores.id,
			{ limit: 5 },
		);
		expect(k.result(rows, (r) => r.code).nextCursor).toBeNull();
	});

	it("builds the after-cursor condition, converting the value", () => {
		const cursor = encodeKeyset({
			sort: "createdAt:desc",
			value: "2025-08-01T00:00:00.000Z",
			id: ID,
		});
		const seen: string[] = [];
		const k = keyset(
			{ field: "createdAt", direction: "desc" },
			stores.createdAt,
			stores.id,
			{ limit: 2, cursor },
			(v) => {
				seen.push(v);
				return new Date(v);
			},
		);
		expect(k.where).toBeDefined();
		expect(seen).toEqual(["2025-08-01T00:00:00.000Z"]);
	});
});

describe("escapeLike", () => {
	it("escapes LIKE wildcards", () => {
		expect(escapeLike("50%_a\\b")).toBe("50\\%\\_a\\\\b");
	});
});
