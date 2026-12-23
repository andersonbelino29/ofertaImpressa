import { describe, expect, it } from "bun:test";
import { createTestBilling, ORG_A } from "../testing/fixtures";
import { createAccountAccess } from "./public-api";

describe("AccountAccess", () => {
	it("delegates to the subscription (creating it on first access)", async () => {
		const t = createTestBilling(3);
		const access = createAccountAccess(t.subscriptions);
		expect(await access.hasAccess(ORG_A)).toBe(true);
		expect(t.uow.rows.has(ORG_A)).toBe(true);
	});
});
