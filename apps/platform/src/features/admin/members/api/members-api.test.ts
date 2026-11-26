import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { list, mockFetch } from "@/testing/fetch-mock";
import { membersApi } from "./members-api";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

describe("membersApi", () => {
	it("lists members from api-auth with search", async () => {
		const fetch = mockFetch({
			"GET /v1/organization/members": () => list([{ id: "m1" }]),
		});
		await expect(membersApi.list("ana")).resolves.toEqual({
			items: [{ id: "m1" }],
			hasMore: false,
		});
		const request = fetch.last("GET", /members/);
		expect(request?.url.searchParams.get("search")).toBe("ana");
		expect(request?.url.searchParams.get("limit")).toBe("100");
	});

	it("goes through the organization client for invitations and changes", async () => {
		authClientMock.organization.listInvitations.mockResolvedValueOnce({
			data: [{ id: "i1" }],
			error: null,
		});
		await expect(membersApi.invitations()).resolves.toEqual([{ id: "i1" }]);
		authClientMock.organization.listInvitations.mockResolvedValueOnce({
			data: null,
			error: null,
		});
		await expect(membersApi.invitations()).resolves.toEqual([]);

		await membersApi.invite({ email: "a@x.com", role: "admin" });
		expect(authClientMock.organization.inviteMember).toHaveBeenCalledWith({
			email: "a@x.com",
			role: "admin",
		});
		await membersApi.updateRole({ memberId: "m1", role: "member" });
		expect(authClientMock.organization.updateMemberRole).toHaveBeenCalledWith({
			memberId: "m1",
			role: "member",
		});
		await membersApi.remove("m1");
		expect(authClientMock.organization.removeMember).toHaveBeenCalledWith({
			memberIdOrEmail: "m1",
		});
		await membersApi.cancelInvitation("i1");
		expect(authClientMock.organization.cancelInvitation).toHaveBeenCalledWith({
			invitationId: "i1",
		});
	});

	it("throws the Better Auth error code", async () => {
		authClientMock.organization.inviteMember.mockResolvedValueOnce(
			authFailure("USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION"),
		);
		await expect(
			membersApi.invite({ email: "a@x.com", role: "member" }),
		).rejects.toMatchObject({
			code: "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION",
		});
	});
});
