import { describe, expect, it } from "bun:test";
import { z } from "zod";
import type { Problem } from "../schemas/problem.schema";
import { buildTestApp, call } from "../testing/test-app";
import { decodeCursor, encodeCursor } from "./cursor";
import { paginate } from "./paginate";

const app = buildTestApp();

type Page = {
	data: { id: string }[];
	meta: {
		page: { limit: number; hasMore: boolean; nextCursor: string | null };
	};
};
const getPage = async (query: string) =>
	(await (await call(app, `/items${query}`)).json()) as Page;

describe("cursor pagination", () => {
	it("walks the list with an opaque cursor", async () => {
		const first = await getPage("?limit=2");
		expect(first.data.map((i) => i.id)).toEqual(["item-1", "item-2"]);
		expect(first.meta.page).toMatchObject({ limit: 2, hasMore: true });

		const second = await getPage(
			`?limit=2&cursor=${first.meta.page.nextCursor}`,
		);
		expect(second.data.map((i) => i.id)).toEqual(["item-3", "item-4"]);

		const last = await getPage(
			`?limit=2&cursor=${second.meta.page.nextCursor}`,
		);
		expect(last.data).toHaveLength(1);
		expect(last.meta.page).toEqual({
			limit: 2,
			hasMore: false,
			nextCursor: null,
		});
	});

	it("defaults the limit to 20 and caps it at 100", async () => {
		expect((await getPage("")).meta.page.limit).toBe(20);
		expect((await call(app, "/items?limit=101")).status).toBe(400);
		expect((await call(app, "/items?limit=0")).status).toBe(400);
	});

	it("rejects invalid cursors with 400", async () => {
		const res = await call(app, "/items?cursor=not-a-cursor");
		expect(res.status).toBe(400);
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("invalid_input");
		expect(problem.errors?.[0]?.path).toBe("cursor");
	});

	it("paginate() computes hasMore from limit + 1 rows", () => {
		expect(paginate([1, 2, 3], 2, (n) => n).page).toEqual({
			limit: 2,
			hasMore: true,
			nextCursor: encodeCursor(2),
		});
		expect(paginate([1], 2, (n) => n).page.nextCursor).toBeNull();
		expect(
			decodeCursor(encodeCursor({ a: 1 }), z.object({ a: z.number() })),
		).toEqual({ a: 1 });
	});
});
