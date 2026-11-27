import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
	TEST_SESSION,
} from "@/features/auth/testing/auth-client-mock";
import { ensureActiveOrganization } from "./ensure-active-organization";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

describe("ensureActiveOrganization", () => {
	it("keeps the session organization when it is still in the list", async () => {
		await expect(ensureActiveOrganization()).resolves.toEqual({
			ok: true,
			organizationId: "org-1",
		});
		expect(authClientMock.organization.setActive).not.toHaveBeenCalled();
	});

	it("activates the first organization when the session has none", async () => {
		authClientMock.getSession
			.mockResolvedValueOnce({
				data: {
					...TEST_SESSION,
					session: { ...TEST_SESSION.session, activeOrganizationId: null },
				},
				error: null,
			})
			.mockResolvedValueOnce({ data: TEST_SESSION, error: null });

		await expect(ensureActiveOrganization()).resolves.toEqual({
			ok: true,
			organizationId: "org-1",
		});
		expect(authClientMock.organization.setActive).toHaveBeenCalledWith({
			organizationId: "org-1",
		});
	});

	it("returns none when the user has no organizations", async () => {
		authClientMock.organization.list.mockResolvedValueOnce({
			data: [],
			error: null,
		});
		await expect(ensureActiveOrganization()).resolves.toEqual({
			ok: false,
			reason: "none",
		});
	});

	it("returns set_active_error when activation fails", async () => {
		authClientMock.getSession.mockResolvedValue({
			data: {
				...TEST_SESSION,
				session: { ...TEST_SESSION.session, activeOrganizationId: null },
			},
			error: null,
		});
		authClientMock.organization.setActive.mockResolvedValueOnce(
			authFailure("forbidden", 403),
		);
		await expect(ensureActiveOrganization()).resolves.toEqual({
			ok: false,
			reason: "set_active_error",
		});
	});
});
