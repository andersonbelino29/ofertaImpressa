import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "@offer-hub/auth/testing";
import { type CreateApiOptions, createApi, ok } from "@offer-hub/http";
import { createApiDocs } from "./create-api-docs";

const t = await createTestAuth();
afterAll(() => t.close());

type Spec = {
	info: { title: string; version: string; description?: string };
	servers?: { url: string; description?: string }[];
	tags: { name: string }[];
	paths: Record<string, unknown>;
	components: { securitySchemes: Record<string, { name?: string }> };
};

async function specOf(docs: CreateApiOptions["docs"]) {
	const app = createApi({
		name: "x",
		version: "1",
		telemetry: { drain: () => {} },
		docs,
	}).get("/v1/things", () => ok([]), { detail: { tags: ["Things"] } });
	return (await (
		await app.handle(new Request("http://localhost/docs/json"))
	).json()) as Spec;
}

describe("createApiDocs", () => {
	it("builds a business API document from options", async () => {
		const spec = await specOf(
			await createApiDocs({
				title: "Things API",
				version: "2.0.0",
				description: "Things.",
				environment: "test",
				publicUrl: "http://localhost:4000",
				tags: [{ name: "Things", description: "All the things" }],
			}),
		);
		expect(spec.info).toMatchObject({
			title: "Things API",
			version: "2.0.0",
			description: "Things.",
		});
		expect(spec.servers).toEqual([
			{ url: "http://localhost:4000", description: "test" },
		]);
		expect(spec.tags.map((tag) => tag.name)).toEqual(["Health", "Things"]);
		// Default: every credential type.
		expect(Object.keys(spec.components.securitySchemes).sort()).toEqual([
			"apiKeyAuth",
			"bearerAuth",
			"cookieAuth",
		]);
		expect(spec.components.securitySchemes.cookieAuth?.name).toBe(
			"ofertahub-auth.session_token",
		);
		expect(spec.components.securitySchemes.apiKeyAuth?.name).toBe("x-api-key");
		expect(Object.keys(spec.paths).some((p) => p.startsWith("/api/auth"))).toBe(
			false,
		);
	});

	it("includes Better Auth (grouped by area) when given an auth instance", async () => {
		const spec = await specOf(
			await createApiDocs({
				title: "Auth API",
				version: "1.0.0",
				betterAuth: t.auth,
				security: ["cookieAuth", "bearerAuth"],
			}),
		);
		expect(spec.paths["/api/auth/sign-in/email"]).toBeDefined();
		expect(spec.tags.map((tag) => tag.name)).toEqual(
			expect.arrayContaining([
				"Authentication",
				"Sessions",
				"Organizations",
				"API Keys",
			]),
		);
		expect(Object.keys(spec.components.securitySchemes).sort()).toEqual([
			"bearerAuth",
			"cookieAuth",
		]);
	});
});
