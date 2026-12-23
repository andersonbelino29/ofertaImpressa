import { describe, expect, it } from "bun:test";
import { createUnavailableTextModel } from "@offer-hub/ai";
import { FakeTextModel } from "@offer-hub/ai/testing";
import {
	integrationsStatus,
	integrationsStatusSchema,
} from "./integrations.schemas";

describe("integrationsStatus", () => {
	it("reports the AI provider, ERP by files and the simulated channel", () => {
		const configured = integrationsStatus(new FakeTextModel(), false);
		expect(configured).toEqual({
			ai: { configured: true, provider: "fake", model: "fake-model" },
			erpImport: "files",
			messaging: "simulated",
		});
		expect(integrationsStatusSchema.parse(configured)).toEqual(configured);
		expect(integrationsStatus(new FakeTextModel(), true).messaging).toBe(
			"whatsapp",
		);
		expect(integrationsStatus(createUnavailableTextModel(), false).ai).toEqual({
			configured: false,
			provider: "none",
			model: null,
		});
	});
});
