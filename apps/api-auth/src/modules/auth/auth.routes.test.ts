import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "@offer-hub/auth/testing";
import { errorPlugin } from "@offer-hub/http";
import { Elysia } from "elysia";
import { authRoutes } from "./auth.routes";

const t = await createTestAuth();
afterAll(() => t.close());

const app = new Elysia().use(errorPlugin()).use(authRoutes(t.auth));
const call = (path: string, init?: RequestInit) =>
	app.handle(new Request(`http://localhost:3002${path}`, init));

describe("authRoutes", () => {
	it("forwards GET to the Better Auth handler", async () => {
		const res = await call("/api/auth/ok");
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ ok: true });
	});

	it("answers 405 with an Allow header for other methods", async () => {
		const res = await call("/api/auth/ok", { method: "DELETE" });
		expect(res.status).toBe(405);
		expect(res.headers.get("allow")).toBe("GET, POST");
		expect(await res.json()).toMatchObject({ code: "method_not_allowed" });
	});
});
