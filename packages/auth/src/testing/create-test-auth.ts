import { createTestDb, type TestDatabase } from "@offer-hub/db/testing";
import type { AuditInput } from "evlog";
import type { AuthConfig } from "../config/auth-config";
import { type AuthEmail, createAuth } from "../server/create-auth";
import {
	createMemoryStorage,
	type MemoryStorage,
} from "../storage/memory-storage";

export const TEST_AUTH_CONFIG: AuthConfig = {
	BETTER_AUTH_URL: "http://localhost:3002",
	BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-0123",
	CORS_ORIGIN: "http://localhost:3001",
	rateLimit: false,
	silent: true,
};

export const TEST_PASSWORD = "correct-horse-battery";

export async function createTestAuth(config: Partial<AuthConfig> = {}) {
	const db: TestDatabase = await createTestDb();
	const storage: MemoryStorage = createMemoryStorage();
	const audits: AuditInput[] = [];
	const emails: AuthEmail[] = [];
	const auth = createAuth(
		{ ...TEST_AUTH_CONFIG, ...config },
		{
			db,
			secondaryStorage: storage,
			audit: (entry) => audits.push(entry),
			mailer: async (email) => {
				emails.push(email);
			},
		},
	);

	async function signUp(email: string, name = email.split("@")[0] ?? "user") {
		const { headers, response } = await auth.api.signUpEmail({
			body: { email, password: TEST_PASSWORD, name },
			returnHeaders: true,
		});
		const token = headers.get("set-auth-token");
		if (!token) throw new Error("bearer plugin did not return set-auth-token");
		return {
			userId: response.user.id,
			token,
			headers: new Headers({ authorization: `Bearer ${token}` }),
		};
	}

	async function createActiveOrganization(headers: Headers, slug: string) {
		const created = await auth.api.createOrganization({
			body: { name: slug, slug },
			headers,
		});
		if (!created) throw new Error("organization was not created");
		await auth.api.setActiveOrganization({
			body: { organizationId: created.id },
			headers,
		});
		return created;
	}

	async function addMember(
		organizationId: string,
		userId: string,
		role: "owner" | "admin" | "member",
	) {
		return auth.api.addMember({ body: { organizationId, userId, role } });
	}

	return {
		auth,
		db,
		storage,
		audits,
		emails,
		signUp,
		createActiveOrganization,
		addMember,
		close: () => db.close(),
	};
}

export type TestAuth = Awaited<ReturnType<typeof createTestAuth>>;
