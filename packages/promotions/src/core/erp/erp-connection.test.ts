import { describe, expect, it } from "bun:test";
import { storedConnection } from "../../testing/erp-connection-repository.contract";
import { toConnectionView } from "./erp-connection";

describe("toConnectionView", () => {
	it("shows the connection without the password", () => {
		const stored = storedConnection("org");
		const view = toConnectionView(stored);
		expect(view).toEqual({
			provider: "sysmo",
			baseUrl: stored.baseUrl,
			username: "user",
			partnerKey: "sysmo",
			enabled: true,
			storeCodes: stored.storeCodes,
			hasPassword: true,
			updatedAt: stored.updatedAt,
		});
		expect(JSON.stringify(view)).not.toContain("secret");
	});

	it("says when no password is saved", () => {
		expect(
			toConnectionView(storedConnection("org", { passwordCipher: "" }))
				.hasPassword,
		).toBe(false);
	});
});
