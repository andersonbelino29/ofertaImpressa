import { expect } from "bun:test";
import { FakeTextModel } from "@offer-hub/ai/testing";
import { createTestAuth, TEST_PASSWORD } from "@offer-hub/auth/testing";
import { FakeWhatsappGateway } from "@offer-hub/communication/testing";
import { GeoService } from "@offer-hub/geo";
import { FakeAddressLookup, FakeCompanyLookup } from "@offer-hub/geo/testing";
import { RecordingEventPublisher } from "@offer-hub/kernel/testing";
import { FakeErpClient } from "@offer-hub/promotions/testing";
import { MemoryFileStorage } from "@offer-hub/storage/testing";
import { auditEvents } from "@offer-hub/telemetry";
import type { AuditInput } from "evlog";
import { createAreas } from "../areas";
import { createPlatformApi } from "../create-platform-api";

/**
 * The whole api-platform (every area, real wiring) on Better Auth + PGlite,
 * with fake external providers (CEP/CNPJ, AI, file storage). For critical
 * flows across areas; each area's routes have their own fixture.
 */
export async function createPlatformFixture(slug = "acme") {
	const t = await createTestAuth();
	const recorded = new RecordingEventPublisher();
	const audits: AuditInput[] = [];
	const model = new FakeTextModel();
	const storage = new MemoryFileStorage();
	const addresses = new FakeAddressLookup();
	const companies = new FakeCompanyLookup();
	const erp = new FakeErpClient();
	const whatsapp = new FakeWhatsappGateway();
	const areas = createAreas({
		db: t.db,
		events: auditEvents(recorded, { audit: (entry) => audits.push(entry) }),
		model,
		trialDays: 30,
		secret: "platform-fixture-secret-0123456789abcdef",
		erpClient: erp,
		whatsapp: {
			publishableKey: "pk_live_test",
			webhookBaseUrl: "https://api.example.com",
		},
		whatsappGateway: whatsapp,
	});
	const app = await createPlatformApi({
		auth: t.auth,
		areas,
		geo: new GeoService({ addresses, companies }),
		storage,
		ai: model,
		checks: [{ name: "db", check: async () => {} }],
		db: t.db,
		ops: {
			email: "ops@ofertahub.test",
			password: "ops-fixture-password",
			sessionSecret: "platform-fixture-secret-0123456789abcdef",
		},
		config: {
			serviceName: "platform-api",
			version: "0.0.0-test",
			environment: "test",
			corsOrigin: [
				"http://localhost:3001",
				"http://localhost:3003",
				"http://localhost:5173",
			],
			publicUrl: "http://localhost:3000",
		},
	});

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

	return {
		...t,
		app,
		call,
		send,
		signUpWithOrg,
		joinAs,
		erp,
		whatsapp,
		owner,
		areas,
		events: recorded,
		model,
		storage,
		addresses,
		companies,
		audits,
	};
}

export type Body<T> = { data: T; meta: Record<string, unknown> };
