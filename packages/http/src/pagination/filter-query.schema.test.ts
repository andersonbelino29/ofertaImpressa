import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { createApi } from "../app/create-api";
import type { Problem } from "../schemas/problem.schema";
import { call, quietTelemetry } from "../testing/test-app";
import { csvEnumQuery, csvUuidQuery, textQuery } from "./filter-query.schema";

const ID_A = "0190a000-0000-7000-8000-000000000001";
const ID_B = "0190a000-0000-7000-8000-000000000002";

const app = createApi({
	name: "filter-test",
	version: "0",
	telemetry: quietTelemetry,
}).get("/things", ({ query }) => query, {
	query: z.object({
		search: textQuery(20),
		status: csvEnumQuery(["active", "inactive"]),
		ids: csvUuidQuery,
	}),
});

const get = (query: string) => call(app, `/things?${query}`);
const json = async (query: string) => (await get(query)).json();

describe("csvEnumQuery", () => {
	it("splits comma-separated values and drops duplicates", async () => {
		expect(await json("status=active,inactive,active")).toEqual({
			status: ["active", "inactive"],
		});
	});

	it("accepts a single value and repeated keys", async () => {
		expect(await json("status=active")).toEqual({ status: ["active"] });
		expect(await json("status=active&status=inactive")).toEqual({
			status: ["active", "inactive"],
		});
	});

	it("400 with errors[] when one value is not allowed", async () => {
		const res = await get("status=active,deleted");
		expect(res.status).toBe(400);
		expect(((await res.json()) as Problem).errors?.[0]?.path).toContain(
			"status",
		);
	});
});

describe("csvUuidQuery", () => {
	it("splits ids", async () => {
		expect(await json(`ids=${ID_A},${ID_B}`)).toEqual({ ids: [ID_A, ID_B] });
	});

	it("400 when an id is not a uuid", async () => {
		expect((await get(`ids=${ID_A},nope`)).status).toBe(400);
	});
});

describe("textQuery", () => {
	it("keeps commas typed by the user and trims", async () => {
		expect(await json(`search=${encodeURIComponent(" Rua A, 10 ")}`)).toEqual({
			search: "Rua A, 10",
		});
	});

	it("400 when longer than the limit", async () => {
		expect((await get(`search=${"x".repeat(21)}`)).status).toBe(400);
	});

	it("documents as plain JSON Schema (OpenAPI output mode)", () => {
		expect(() =>
			z.toJSONSchema(
				z.object({
					search: textQuery(),
					status: csvEnumQuery(["a"]),
					ids: csvUuidQuery,
				}),
			),
		).not.toThrow();
	});
});
