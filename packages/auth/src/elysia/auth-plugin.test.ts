import { afterAll, describe, expect, it } from "bun:test";
import { Elysia } from "elysia";
import { API_KEY_HEADER } from "../api-keys/api-key-config";
import { AuthError } from "../errors/auth-error";
import { createOwnerFixture } from "../testing/fixtures";
import { authPlugin } from "./auth-plugin";

const f = await createOwnerFixture();
afterAll(() => f.close());

const app = new Elysia()
	.onError(({ error, set }) => {
		if (error instanceof AuthError) {
			set.status = error.status;
			return { code: error.code };
		}
	})
	.use(authPlugin(f.auth))
	.get("/me", ({ authContext }) => authContext, { auth: true })
	.post("/keys", () => "created", {
		auth: { permission: "apiKey:create", allow: ["user"] },
	});

const call = (path: string, headers: Headers, method = "GET") =>
	app.handle(new Request(`http://localhost${path}`, { method, headers }));

describe("authPlugin macro", () => {
	it("responds 401 without credentials", async () => {
		const res = await call("/me", new Headers());
		expect(res.status).toBe(401);
		expect(await res.json()).toEqual({ code: "unauthenticated" });
	});

	it("injects authContext with valid credentials", async () => {
		const res = await call("/me", f.owner.headers);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { organizationId: string };
		expect(body.organizationId).toBe(f.organizationId);
	});

	it("responds 403 when the permission is missing", async () => {
		const member = await f.joinAs("member@example.com", "member");
		expect((await call("/keys", member.headers, "POST")).status).toBe(403);
	});

	it("responds 403 when the credential type is not allowed", async () => {
		const created = await f.issueOrgKey("macro");
		const headers = new Headers({ [API_KEY_HEADER]: created.key });
		expect((await call("/keys", headers, "POST")).status).toBe(403);
	});

	it("responds 200 with the right permission", async () => {
		expect((await call("/keys", f.owner.headers, "POST")).status).toBe(200);
	});
});
