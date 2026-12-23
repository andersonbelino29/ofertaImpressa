import { afterAll, describe, expect, it } from "bun:test";
import { createUnavailableTextModel } from "@offer-hub/ai";
import { FakeTextModel } from "@offer-hub/ai/testing";
import {
	connectWhatsapp,
	createTestCommunicationOnDb,
	type TestCommunicationOnDb,
} from "@offer-hub/communication/testing";
import type { Problem } from "@offer-hub/http";
import { createAreaFixture } from "../../testing/area-fixture";
import { integrationsModule, integrationsTags } from "./integrations.module";
import type { IntegrationsStatus } from "./integrations.schemas";

type Body<T> = { data: T; meta: { requestId: string } };

let comm: TestCommunicationOnDb;
const configured = await createAreaFixture((t) => {
	comm = createTestCommunicationOnDb(t.db);
	return integrationsModule({
		auth: t.auth,
		ai: new FakeTextModel(),
		communication: comm,
	});
});
const missing = await createAreaFixture(
	(t) =>
		integrationsModule({
			auth: t.auth,
			ai: createUnavailableTextModel(),
			communication: createTestCommunicationOnDb(t.db),
		}),
	"beta",
);
afterAll(async () => {
	await configured.close();
	await missing.close();
});

describe("GET /v1/integrations/status", () => {
	it("401 without credentials", async () => {
		const res = await configured.send("GET", "/v1/integrations/status", {});
		expect(res.status).toBe(401);
		expect(((await res.json()) as Problem).code).toBe("unauthenticated");
	});

	it("200 for any member, with the configured model", async () => {
		const member = await configured.joinAs("member@acme.com", "member");
		const res = await configured.send(
			"GET",
			"/v1/integrations/status",
			member.bearer,
		);
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<IntegrationsStatus>;
		expect(body.data).toEqual({
			ai: { configured: true, provider: "fake", model: "fake-model" },
			erpImport: "files",
			messaging: "simulated",
		});
		expect(body.meta.requestId).toBeTruthy();
	});

	it("reports `whatsapp` once the organization's number is connected", async () => {
		await connectWhatsapp(comm, configured.owner.organizationId);
		const res = await configured.send(
			"GET",
			"/v1/integrations/status",
			configured.owner.bearer,
		);
		expect(
			((await res.json()) as Body<IntegrationsStatus>).data.messaging,
		).toBe("whatsapp");
	});

	it("says the AI is pending when no key is configured", async () => {
		const res = await missing.send(
			"GET",
			"/v1/integrations/status",
			missing.owner.bearer,
		);
		expect(res.status).toBe(200);
		const body = (await res.json()) as Body<IntegrationsStatus>;
		expect(body.data.ai).toEqual({
			configured: false,
			provider: "none",
			model: null,
		});
	});

	it("documents the Integrations section", () => {
		expect(integrationsTags.map((tag) => tag.name)).toEqual(["Integrations"]);
	});
});
