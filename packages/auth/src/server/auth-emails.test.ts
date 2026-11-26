import { afterAll, describe, expect, it, spyOn } from "bun:test";
import { createTestAuth } from "../testing/create-test-auth";
import { logMailer } from "./create-auth";

const t = await createTestAuth();
afterAll(() => t.close());

describe("account e-mails", () => {
	it("sends the password reset link to the mailer", async () => {
		await t.signUp("reset@acme.com");
		await t.auth.api.requestPasswordReset({
			body: {
				email: "reset@acme.com",
				redirectTo: "http://localhost:3001/reset-password",
			},
		});
		const email = t.emails.find((e) => e.kind === "reset_password");
		expect(email).toMatchObject({ to: "reset@acme.com" });
		expect(email?.url).toContain("reset-password");
	});

	it("sends invitations with a link to the panel", async () => {
		const owner = await t.signUp("owner-invite@acme.com");
		const org = await t.createActiveOrganization(owner.headers, "invite-org");
		await t.auth.api.createInvitation({
			body: { email: "new@acme.com", role: "member", organizationId: org.id },
			headers: owner.headers,
		});
		const email = t.emails.find((e) => e.kind === "invitation");
		expect(email?.to).toBe("new@acme.com");
		expect(email?.url).toStartWith("http://localhost:3001/accept-invitation/");
	});

	it("logs the link when there is no e-mail provider", async () => {
		const info = spyOn(console, "info").mockImplementation(() => {});
		await logMailer({
			kind: "invitation",
			to: "a@b.com",
			subject: "s",
			url: "u",
		});
		expect(info).toHaveBeenCalledWith("[auth e-mail] invitation → a@b.com: u");
		info.mockRestore();
	});
});
