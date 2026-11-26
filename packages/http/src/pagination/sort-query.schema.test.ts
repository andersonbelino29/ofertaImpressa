import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { createApi } from "../app/create-api";
import type { Problem } from "../schemas/problem.schema";
import { call, quietTelemetry } from "../testing/test-app";
import { sortQuery } from "./sort-query.schema";

const sort = sortQuery(["name", "createdAt"], "name:asc");

const app = createApi({
	name: "sort-test",
	version: "0",
	telemetry: quietTelemetry,
}).get("/things", ({ query }) => sort.parse(query.sort), {
	query: z.object({ sort: sort.schema }),
});

const get = (query: string) => call(app, `/things${query}`);

describe("sortQuery", () => {
	it("uses the default when sort is missing", async () => {
		expect(await (await get("")).json()).toEqual({
			field: "name",
			direction: "asc",
		});
	});

	it("parses an allowed field and direction", async () => {
		expect(await (await get("?sort=createdAt:desc")).json()).toEqual({
			field: "createdAt",
			direction: "desc",
		});
	});

	it("400 with errors[] for a field outside the allow-list", async () => {
		const res = await get("?sort=password:asc");
		expect(res.status).toBe(400);
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("invalid_input");
		expect(problem.errors?.[0]?.path).toBe("sort");
	});

	it("400 for a bad direction", async () => {
		expect((await get("?sort=name:up")).status).toBe(400);
	});
});
