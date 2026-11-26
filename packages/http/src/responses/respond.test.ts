import { describe, expect, it } from "bun:test";
import { buildTestApp, call } from "../testing/test-app";

const app = buildTestApp();

describe("response envelopes", () => {
	it("wraps items with meta.requestId", async () => {
		const res = await call(app, "/item", {
			headers: { "x-request-id": "r-1" },
		});
		expect(res.status).toBe(200);
		expect(await res.json()).toMatchObject({
			data: { id: "1" },
			meta: { requestId: "r-1" },
		});
	});

	it("returns 201 on create and 204 without body on delete", async () => {
		expect((await call(app, "/item", { method: "POST" })).status).toBe(201);
		const deleted = await call(app, "/item", { method: "DELETE" });
		expect(deleted.status).toBe(204);
		expect(await deleted.text()).toBe("");
	});
});

describe("problemResponses", () => {
	it("maps each status to the Problem schema", async () => {
		const { problemResponses, authErrorResponses, inputErrorResponses } =
			await import("../schemas/error-responses");
		const { problemSchema } = await import("../schemas/problem.schema");
		expect(problemResponses(404, 409)).toEqual({
			404: problemSchema,
			409: problemSchema,
		});
		expect(Object.keys(authErrorResponses)).toEqual(["401", "403"]);
		expect(Object.keys(inputErrorResponses)).toEqual(["400", "401", "403"]);
	});
});
