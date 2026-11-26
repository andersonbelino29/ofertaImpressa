import { expect } from "bun:test";
import { createApi } from "@offer-hub/http";
import { accountRoutes } from "../elysia/account-routes";
import { createTestAuth, TEST_PASSWORD } from "./create-test-auth";

/**
 * Better Auth on PGlite + the account routes (`/v1/me`, members, API keys)
 * behind the same `createApi` the APIs use, with an owner already signed up.
 */
export async function createAccountFixture(slug = "acme") {
	const t = await createTestAuth();
	const app = createApi({
		name: "account-test",
		version: "0.0.0-test",
		telemetry: { drain: () => {} },
	}).use(accountRoutes({ auth: t.auth, db: t.db }));

	async function authPost(
		path: string,
		body: unknown,
		headers: Record<string, string> = {},
	) {
		const res = await t.auth.handler(
			new Request(`http://localhost:3002/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3001",
					...headers,
				},
				body: JSON.stringify(body),
			}),
		);
		expect(res.status).toBe(200);
		return res;
	}

	async function signUpWithOrg(email: string, orgSlug: string) {
		const signUp = await authPost("/sign-up/email", {
			email,
			password: TEST_PASSWORD,
			name: email,
		});
		const bearer = {
			authorization: `Bearer ${signUp.headers.get("set-auth-token") ?? ""}`,
		};
		const org = (await (
			await authPost(
				"/organization/create",
				{ name: orgSlug, slug: orgSlug },
				bearer,
			)
		).json()) as { id: string };
		await authPost(
			"/organization/set-active",
			{ organizationId: org.id },
			bearer,
		);
		return { bearer, organizationId: org.id };
	}

	const call = (path: string, init: RequestInit = {}) =>
		app.handle(new Request(`http://localhost:3002${path}`, init));

	const owner = await signUpWithOrg(`owner@${slug}.com`, slug);

	return { ...t, app, call, authPost, signUpWithOrg, owner };
}

export type Body<T> = { data: T; meta: Record<string, unknown> };
