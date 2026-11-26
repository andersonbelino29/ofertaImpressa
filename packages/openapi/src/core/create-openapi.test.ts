import { describe, expect, it } from "bun:test";
import { createApi, ok } from "@offer-hub/http";
import { createOpenApi } from "./create-openapi";

const app = createApi({
	name: "test-api",
	version: "1.2.3",
	telemetry: { drain: () => {} },
	docs: createOpenApi({
		title: "Test API",
		version: "1.2.3",
		security: ["bearerAuth"],
		tags: [{ name: "Things" }],
	}),
})
	.get("/things", () => ok([]), { detail: { tags: ["Things"] } })
	.get("/things/export.csv", () => "a;b", { detail: { tags: ["Things"] } });

const call = (path: string) =>
	app.handle(new Request(`http://localhost${path}`));

type Spec = {
	info: { title: string; version: string };
	tags: { name: string }[];
	components: {
		securitySchemes: Record<string, unknown>;
		schemas: Record<string, unknown>;
	};
	paths: Record<string, unknown>;
};

describe("createOpenApi", () => {
	it("serves the spec with the offered schemes and shared components", async () => {
		const res = await call("/docs/json");
		expect(res.status).toBe(200);
		const spec = (await res.json()) as Spec;
		expect(spec.info).toMatchObject({ title: "Test API", version: "1.2.3" });
		expect(Object.keys(spec.components.securitySchemes)).toEqual([
			"bearerAuth",
		]);
		expect(spec.components.schemas.Problem).toBeDefined();
		expect(spec.components.schemas.PageMeta).toBeDefined();
		expect(spec.components.schemas.ResponseMeta).toBeDefined();
	});

	it("lists kit tags first, then the API's own, and documents kit routes", async () => {
		const spec = (await (await call("/docs/json")).json()) as Spec;
		expect(spec.tags.map((t) => t.name)).toEqual(["Health", "Things"]);
		expect(spec.paths["/health"]).toBeDefined();
		expect(spec.paths["/things"]).toBeDefined();
		expect(spec.paths["/docs"]).toBeUndefined();
	});

	it("documents routes with a dot in the path (CSV exports)", async () => {
		const spec = (await (await call("/docs/json")).json()) as Spec;
		expect(Object.keys(spec.paths)).toContain("/things/export.csv");
	});

	it("serves the Scalar UI at /docs", async () => {
		expect((await call("/docs")).status).toBe(200);
	});
});

describe("createApi without docs", () => {
	it("has no /docs", async () => {
		const bare = createApi({
			name: "bare",
			version: "1",
			telemetry: { drain: () => {} },
		});
		expect(
			(await bare.handle(new Request("http://localhost/docs"))).status,
		).toBe(404);
	});
});
