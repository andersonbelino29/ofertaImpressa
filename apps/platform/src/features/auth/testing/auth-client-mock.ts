import { vi } from "vitest";

/**
 * Stand-in for `@/lib/auth-client` (Better Auth client). In a test:
 *
 * ```ts
 * vi.mock("@/lib/auth-client", async () =>
 *   (await import("@/features/auth/testing/auth-client-mock")).authClientModule,
 * );
 * import { authClientMock, resetAuthClientMock } from "@/features/auth/testing/auth-client-mock";
 * beforeEach(resetAuthClientMock);
 * ```
 */
const done = <T>(data: T) => ({ data, error: null });

export const TEST_SESSION = {
	user: {
		id: "u-1",
		name: "Ana Souza",
		email: "ana@mercado.com.br",
		image: null,
	},
	session: { id: "s-1", token: "tok-1", activeOrganizationId: "org-1" },
};

export const authClientMock = {
	signIn: { email: vi.fn() },
	signUp: { email: vi.fn() },
	signOut: vi.fn(),
	requestPasswordReset: vi.fn(),
	resetPassword: vi.fn(),
	getSession: vi.fn(),
	useSession: vi.fn(),
	updateUser: vi.fn(),
	changePassword: vi.fn(),
	listSessions: vi.fn(),
	revokeOtherSessions: vi.fn(),
	emailOtp: {
		verifyEmail: vi.fn(),
		sendVerificationOtp: vi.fn(),
	},
	organization: {
		list: vi.fn(),
		create: vi.fn(),
		setActive: vi.fn(),
		listInvitations: vi.fn(),
		inviteMember: vi.fn(),
		updateMemberRole: vi.fn(),
		removeMember: vi.fn(),
		cancelInvitation: vi.fn(),
		acceptInvitation: vi.fn(),
		rejectInvitation: vi.fn(),
	},
	apiKey: { list: vi.fn(), delete: vi.fn() },
};

export const authClientModule = { authClient: authClientMock };

/** Everything succeeds, signed in as Ana with one organization. */
export function resetAuthClientMock() {
	const m = authClientMock;
	m.signIn.email.mockResolvedValue(done({}));
	m.signUp.email.mockResolvedValue(done({}));
	m.signOut.mockResolvedValue(done({}));
	m.requestPasswordReset.mockResolvedValue(done({ status: true }));
	m.resetPassword.mockResolvedValue(done({ status: true }));
	m.emailOtp.verifyEmail.mockResolvedValue(done({ status: true }));
	m.emailOtp.sendVerificationOtp.mockResolvedValue(done({ success: true }));
	m.getSession.mockResolvedValue(done(TEST_SESSION));
	m.useSession.mockReturnValue({ data: TEST_SESSION, isPending: false });
	m.updateUser.mockResolvedValue(done({ status: true }));
	m.changePassword.mockResolvedValue(done({}));
	m.listSessions.mockResolvedValue(done([]));
	m.revokeOtherSessions.mockResolvedValue(done({ status: true }));
	m.organization.list.mockResolvedValue(
		done([{ id: "org-1", name: "Mercado Central", slug: "mercado-central" }]),
	);
	m.organization.create.mockResolvedValue(
		done({ id: "org-1", name: "Mercado Central", slug: "mercado-central" }),
	);
	m.organization.setActive.mockResolvedValue(done({}));
	m.organization.listInvitations.mockResolvedValue(done([]));
	m.organization.inviteMember.mockResolvedValue(done({}));
	m.organization.updateMemberRole.mockResolvedValue(done({}));
	m.organization.removeMember.mockResolvedValue(done({}));
	m.organization.cancelInvitation.mockResolvedValue(done({}));
	m.organization.acceptInvitation.mockResolvedValue(
		done({ member: { organizationId: "org-1" } }),
	);
	m.organization.rejectInvitation.mockResolvedValue(done({}));
	m.apiKey.list.mockResolvedValue(done({ apiKeys: [], total: 0 }));
	m.apiKey.delete.mockResolvedValue(done({ success: true }));
}

export const authFailure = (code: string, status = 400, message = code) => ({
	data: null,
	error: { code, status, message },
});
