import { afterAll, describe, expect, it } from "bun:test";
import { createBillingInfra } from "@offer-hub/billing/infra";
import { createBillingModule } from "@offer-hub/billing/module";
import { RecordingEventPublisher } from "@offer-hub/billing/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { billingModule, billingTags } from "./billing.module";

const billing = {
	current: undefined as ReturnType<typeof createBillingModule> | undefined,
};
const f = await createAreaFixture((t) => {
	billing.current = createBillingModule({
		...createBillingInfra({ db: t.db }),
		events: new RecordingEventPublisher(),
		trialDays: 30,
	});
	return billingModule({ auth: t.auth, billing: billing.current });
});
afterAll(() => f.close());

describe("billingModule (critical flow)", () => {
	it("documents the Account section", () => {
		expect(billingTags.map((t) => t.name)).toEqual(["Account"]);
	});

	it("first access over HTTP creates the trial the stations then check", async () => {
		const res = await f.call("/v1/account", { headers: f.owner.bearer });
		const body = (await res.json()) as {
			data: { status: string; hasAccess: boolean };
		};
		expect(res.status).toBe(200);
		expect(body.data).toMatchObject({ status: "trialing", hasAccess: true });
		expect(
			await billing.current?.access.hasAccess(f.owner.organizationId),
		).toBe(true);
	});
});
