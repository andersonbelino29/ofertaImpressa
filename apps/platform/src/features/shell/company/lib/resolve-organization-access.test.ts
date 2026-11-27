import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
	TEST_SESSION,
} from "@/features/auth/testing/auth-client-mock";
import { resolveOrganizationAccess } from "./resolve-organization-access";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

describe("resolveOrganizationAccess", () => {
	it("is ready when the session already has an active market", async () => {
		await expect(resolveOrganizationAccess()).resolves.toEqual({
			status: "ready",
			organizationId: "org-1",
		});
	});

	it("asks to select when memberships exist but none is active", async () => {
		authClientMock.getSession.mockResolvedValue({
			data: {
				...TEST_SESSION,
				session: { ...TEST_SESSION.session, activeOrganizationId: null },
			},
			error: null,
		});
		await expect(resolveOrganizationAccess()).resolves.toEqual({
			status: "needs_select",
		});
		expect(authClientMock.organization.setActive).not.toHaveBeenCalled();
	});

	it("returns none when the user has no markets", async () => {
		authClientMock.organization.list.mockResolvedValue({
			data: [],
			error: null,
		});
		await expect(resolveOrganizationAccess()).resolves.toEqual({
			status: "none",
		});
	});

	it("returns error when the list fails", async () => {
		authClientMock.organization.list.mockResolvedValue(
			authFailure("UNAUTHORIZED", 401),
		);
		await expect(resolveOrganizationAccess()).resolves.toEqual({
			status: "error",
		});
	});
});
