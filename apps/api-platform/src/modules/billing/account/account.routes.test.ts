import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { API_KEY_CONFIG } from "@offer-hub/auth";
import { createUnitOfWork } from "@offer-hub/billing/infra";
import { createBillingModule } from "@offer-hub/billing/module";
import {
	FixedClock,
	RecordingEventPublisher,
} from "@offer-hub/billing/testing";
import { subscriptions } from "@offer-hub/db/schema/billing";
import { eq } from "drizzle-orm";
import { createAreaFixture } from "../../../testing/area-fixture";
import { billingModule } from "../billing.module";

type Account = {
	status: string;
	plan: string;
	trialEndsAt: string | null;
	daysLeft: number | null;
	hasAccess: boolean;
	trialDays: number;
};

const clock = new FixedClock("2026-11-10T15:00:00.000Z");
const f = await createAreaFixture((t) =>
	billingModule({
		auth: t.auth,
		billing: createBillingModule({
			uow: createUnitOfWork(t.db),
			events: new RecordingEventPublisher(),
			clock,
			trialDays: 30,
		}),
	}),
);
afterAll(() => f.close());

let member: Record<string, string>;
let apiKey: Record<string, string>;

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
	const admin = await f.joinAs("admin@acme.com", "admin");
	const key = await f.auth.api.createApiKey({
		body: {
			configId: API_KEY_CONFIG.org,
			organizationId: f.owner.organizationId,
			userId: admin.userId,
			name: "bi",
		},
	});
	apiKey = { "x-api-key": key.key };
});

const account = async (headers: Record<string, string>) => {
	const res = await f.call("/v1/account", { headers });
	return {
		status: res.status,
		data: ((await res.json()) as { data: Account }).data,
	};
};

describe("GET /v1/account", () => {
	it("401 without credentials", async () => {
		const res = await f.call("/v1/account");
		await res.text();
		expect(res.status).toBe(401);
	});

	it("the first access starts the trial; any member (or key) can read it", async () => {
		const first = await account(member);
		expect(first).toEqual({
			status: 200,
			data: {
				status: "trialing",
				plan: "trial",
				trialEndsAt: "2026-12-10T15:00:00.000Z",
				daysLeft: 30,
				hasAccess: true,
				trialDays: 30,
			},
		});
		clock.advance(86_400_000);
		expect((await account(f.owner.bearer)).data).toMatchObject({
			trialEndsAt: "2026-12-10T15:00:00.000Z",
			daysLeft: 29,
		});
		expect((await account(apiKey)).status).toBe(200);
	});

	it("trial_expired after the trial, without access", async () => {
		clock.advance(29 * 86_400_000);
		expect((await account(f.owner.bearer)).data).toMatchObject({
			status: "trial_expired",
			daysLeft: null,
			hasAccess: false,
		});
	});

	it("a suspended account has no access", async () => {
		await f.db
			.update(subscriptions)
			.set({ status: "suspended" })
			.where(eq(subscriptions.organizationId, f.owner.organizationId));
		expect((await account(f.owner.bearer)).data).toMatchObject({
			status: "suspended",
			hasAccess: false,
		});
	});
});
