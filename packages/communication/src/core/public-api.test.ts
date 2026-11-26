import { describe, expect, it } from "bun:test";
import { createTestCommunication, ORG_A, STORE_A } from "../testing/fixtures";

describe("MessagingDirectory.welcomeText", () => {
	it("renders the store's welcome text for a contact", async () => {
		const t = createTestCommunication();
		expect(
			await t.directory.welcomeText(ORG_A, {
				storeId: STORE_A,
				contactName: "Ana",
			}),
		).toContain("Olá Ana, agradecemos pela visita no Mercado Centro");
	});
});
