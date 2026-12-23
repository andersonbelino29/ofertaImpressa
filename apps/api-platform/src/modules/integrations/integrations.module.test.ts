import { afterAll, describe, expect, it } from "bun:test";
import { createUnavailableTextModel } from "@offer-hub/ai";
import { createTestCommunicationOnDb } from "@offer-hub/communication/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { integrationsModule, integrationsTags } from "./integrations.module";

const f = await createAreaFixture((t) =>
	integrationsModule({
		auth: t.auth,
		ai: createUnavailableTextModel(),
		communication: createTestCommunicationOnDb(t.db),
	}),
);
afterAll(() => f.close());

describe("integrationsModule", () => {
	it("mounts the status route and documents its section", async () => {
		const res = await f.call("/v1/integrations/status", {
			headers: f.owner.bearer,
		});
		expect(res.status).toBe(200);
		expect(
			((await res.json()) as { data: { ai: { configured: boolean } } }).data.ai
				.configured,
		).toBe(false);
		expect(integrationsTags.map((t) => t.name)).toEqual(["Integrations"]);
	});
});
