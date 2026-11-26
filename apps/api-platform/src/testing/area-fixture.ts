import { expect } from "bun:test";
import type { Auth } from "@offer-hub/auth";
import { createTestAuth, TEST_PASSWORD } from "@offer-hub/auth/testing";
import { createApi } from "@offer-hub/http";
import type { AnyElysia } from "elysia";

/**
 * API with ONE area module mounted on real Better Auth + PGlite: what an
 * area's route tests use, so each area is tested without the others (their
 * ports are fakes). The whole app (`create-platform-api.ts`) has its own
 * critical-flow tests in `platform-fixture.ts`.
 *
 * ```ts
 * const f = await createAreaFixture((t) =>
 *   kiosksModule({ auth: t.auth, kiosks: createKiosksModule({...}) }),
 * );
 * const res = await f.send("POST", "/v1/kiosks", f.owner.bearer, body);
 * ```
 */
export async function createAreaFixture(
	mount: (t: {
		auth: Auth;
		db: Awaited<ReturnType<typeof createTestAuth>>["db"];
	}) => AnyElysia,
	slug = "acme",
) {
	const t = await createTestAuth();
	const app = createApi({
		name: "platform-api",
		version: "0.0.0-test",
		environment: "test",
		cors: { origin: "http://localhost:3001" },
	}).use(mount({ auth: t.auth, db: t.db }));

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

	/** A new user that owns a new active organization. */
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
		app.handle(new Request(`http://localhost:3000${path}`, init));

	const send = (
		method: string,
		path: string,
		headers: Record<string, string>,
		body?: unknown,
	) =>
		call(path, {
			method,
			headers: { ...headers, "content-type": "application/json" },
			body: body === undefined ? undefined : JSON.stringify(body),
		});

	const owner = await signUpWithOrg(`owner@${slug}.com`, slug);

	/** Another user of the owner's organization with the given role. */
	async function joinAs(email: string, role: "admin" | "member") {
		const user = await t.signUp(email);
		await t.addMember(owner.organizationId, user.userId, role);
		await t.auth.api.setActiveOrganization({
			body: { organizationId: owner.organizationId },
			headers: user.headers,
		});
		return {
			userId: user.userId,
			bearer: { authorization: `Bearer ${user.token}` },
		};
	}

	return { ...t, app, call, send, signUpWithOrg, joinAs, owner };
}

export type AreaFixture = Awaited<ReturnType<typeof createAreaFixture>>;
