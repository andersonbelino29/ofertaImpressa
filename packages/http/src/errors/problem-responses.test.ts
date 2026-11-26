import { describe, expect, it } from "bun:test";
import type { Problem } from "../schemas/problem.schema";
import { buildTestApp, call } from "../testing/test-app";

const app = buildTestApp();

describe("Problem JSON responses", () => {
	it("maps validation errors to 400 with field errors", async () => {
		const res = await call(app, "/validate", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ name: "x", age: "old" }),
		});
		expect(res.status).toBe(400);
		expect(res.headers.get("content-type")).toBe("application/problem+json");
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("invalid_input");
		expect(problem.type).toBe(
			"https://docs.ofertahub.com/errors/invalid_input",
		);
		expect(problem.errors?.map((e) => e.path)).toEqual(["name", "age"]);
		expect(problem.requestId).toBeTruthy();
	});

	it("maps unknown routes to 404 route_not_found with correlation headers", async () => {
		const res = await call(app, "/nope", {
			headers: { "x-request-id": "r-404" },
		});
		expect(res.status).toBe(404);
		expect(res.headers.get("x-request-id")).toBe("r-404");
		expect(await res.json()).toMatchObject({
			code: "route_not_found",
			requestId: "r-404",
		});
	});

	it("maps AppError and DomainError by shape", async () => {
		const conflict = await call(app, "/conflict");
		expect(conflict.status).toBe(409);
		expect(((await conflict.json()) as Problem).code).toBe("conflict");

		const domain = await call(app, "/domain");
		expect(domain.status).toBe(404);
		expect(((await domain.json()) as Problem).title).toBe("Store not found");
	});

	it("hides internals on 500", async () => {
		const res = await call(app, "/crash");
		expect(res.status).toBe(500);
		const problem = (await res.json()) as Problem;
		expect(problem.code).toBe("internal");
		expect(JSON.stringify(problem)).not.toContain("hunter2");
	});
});
