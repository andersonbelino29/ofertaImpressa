import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { list, ME, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { MembersPage } from "./members-page";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

const OWNER = {
	...ME.owner,
	user: { ...ME.owner.user, id: "u-1", name: "Ana Souza" },
	permissions: {
		member: ["create", "update", "delete", "read"],
		invitation: ["create", "cancel"],
	},
};

const MEMBERS = [
	{
		id: "m1",
		role: "owner",
		createdAt: "2026-01-05T12:00:00.000Z",
		user: { id: "u-1", name: "Ana Souza", email: "ana@mercado.com.br" },
	},
	{
		id: "m2",
		role: "member",
		createdAt: "2026-02-05T12:00:00.000Z",
		user: { id: "u-2", name: "Bruno Lima", email: "bruno@mercado.com.br" },
	},
];

function setup(me: unknown = OWNER, members = MEMBERS) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/organization/members": () => list(members),
	});
}

beforeEach(resetAuthClientMock);

describe("MembersPage", () => {
	it("lists members with role labels, marks you and shows pending invitations", async () => {
		authClientMock.organization.listInvitations.mockResolvedValue({
			data: [
				{
					id: "i1",
					email: "carla@mercado.com.br",
					role: "admin",
					status: "pending",
					expiresAt: "2999-01-01T00:00:00.000Z",
				},
			],
			error: null,
		});
		setup();
		renderWithProviders(<MembersPage />);
		expect(await screen.findByText("Bruno Lima")).toBeInTheDocument();
		expect(screen.getByText("Proprietário")).toBeInTheDocument();
		expect(screen.getByText("Você")).toBeInTheDocument();
		expect(screen.getByText("2 usuários")).toBeInTheDocument();
		expect(await screen.findByText("carla@mercado.com.br")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Convidar usuário" }),
		).toBeInTheDocument();
	});

	it("filters by name or e-mail and shows the empty state", async () => {
		setup();
		renderWithProviders(<MembersPage />);
		await screen.findByText("Bruno Lima");
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Buscar por nome ou e-mail"), "zzz");
		expect(screen.getByText("Nenhum usuário encontrado")).toBeInTheDocument();
	});

	it("invites by e-mail and role, with the duplicate error on the e-mail", async () => {
		authClientMock.organization.inviteMember
			.mockResolvedValueOnce(
				authFailure("USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION"),
			)
			.mockResolvedValueOnce({ data: {}, error: null });
		setup();
		renderWithProviders(<MembersPage />);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Convidar usuário" }),
		);
		const dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar convite" }),
		);
		expect(
			await within(dialog).findByText("Informe um e-mail válido."),
		).toBeInTheDocument();
		await user.type(
			within(dialog).getByLabelText("E-mail"),
			"Novo@Mercado.com.br",
		);
		await user.click(within(dialog).getByLabelText(/Administrador/));
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar convite" }),
		);
		expect(
			await within(dialog).findByText("Esta pessoa já faz parte do mercado."),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar convite" }),
		);
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(authClientMock.organization.inviteMember).toHaveBeenLastCalledWith({
			email: "novo@mercado.com.br",
			role: "admin",
		});
	});

	it("removes a member after confirming", async () => {
		setup();
		renderWithProviders(<MembersPage />);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Ações de Bruno Lima" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Remover" }));
		const dialog = await screen.findByRole("alertdialog");
		expect(within(dialog).getByText("Remover Bruno Lima?")).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Remover" }));
		await waitFor(() =>
			expect(authClientMock.organization.removeMember).toHaveBeenCalledWith({
				memberIdOrEmail: "m2",
			}),
		);
	});

	it("is read-only for an operator and forbidden without member:read", async () => {
		setup({ ...ME.member, permissions: { member: ["read"] } });
		const { unmount } = renderWithProviders(<MembersPage />);
		expect(await screen.findByText("Bruno Lima")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Convidar usuário" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /Ações de/ }),
		).not.toBeInTheDocument();
		unmount();
		setup(ME.none);
		renderWithProviders(<MembersPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("shows the load error", async () => {
		mockFetch({
			"GET /v1/me": () => ok(OWNER),
			"GET /v1/organization/members": () => problem(500, "internal"),
		});
		renderWithProviders(<MembersPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});
	it("changes the role of an operator and cancels a pending invitation", async () => {
		authClientMock.organization.listInvitations.mockResolvedValue({
			data: [
				{
					id: "i1",
					email: "carla@mercado.com.br",
					role: "member",
					status: "pending",
					expiresAt: "2999-01-01T00:00:00.000Z",
				},
			],
			error: null,
		});
		authClientMock.organization.cancelInvitation.mockResolvedValueOnce(
			authFailure("YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION", 403),
		);
		authClientMock.organization.updateMemberRole.mockResolvedValueOnce(
			authFailure("YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER", 403),
		);
		setup();
		renderWithProviders(<MembersPage />);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("combobox", { name: "Papel de Bruno Lima" }),
		);
		await user.click(
			await screen.findByRole("option", { name: "Administrador" }),
		);
		await waitFor(() =>
			expect(authClientMock.organization.updateMemberRole).toHaveBeenCalledWith(
				{
					memberId: "m2",
					role: "admin",
				},
			),
		);
		await user.click(
			screen.getByRole("combobox", { name: "Papel de Bruno Lima" }),
		);
		await user.click(
			await screen.findByRole("option", { name: "Administrador" }),
		);
		await waitFor(() =>
			expect(
				authClientMock.organization.updateMemberRole,
			).toHaveBeenCalledTimes(2),
		);

		const cancel = await screen.findByRole("button", {
			name: "Cancelar convite",
		});
		await user.click(cancel);
		await user.click(cancel);
		await waitFor(() =>
			expect(
				authClientMock.organization.cancelInvitation,
			).toHaveBeenCalledTimes(2),
		);
		expect(authClientMock.organization.cancelInvitation).toHaveBeenCalledWith({
			invitationId: "i1",
		});
	});

	it("shows a toast for other invite errors and keeps the dialog", async () => {
		authClientMock.organization.inviteMember.mockResolvedValueOnce(
			authFailure("YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE", 403),
		);
		setup();
		renderWithProviders(<MembersPage />);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Convidar usuário" }),
		);
		const dialog = await screen.findByRole("dialog");
		await user.type(
			within(dialog).getByLabelText("E-mail"),
			"novo@mercado.com.br",
		);
		await user.click(
			within(dialog).getByRole("button", { name: "Enviar convite" }),
		);
		await waitFor(() =>
			expect(authClientMock.organization.inviteMember).toHaveBeenCalled(),
		);
		expect(screen.getByRole("dialog")).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
	});

	it("keeps the confirmation when removing fails", async () => {
		authClientMock.organization.removeMember.mockResolvedValueOnce(
			authFailure("YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER", 400),
		);
		setup();
		renderWithProviders(<MembersPage />);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Ações de Bruno Lima" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Remover" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Remover" }));
		await waitFor(() =>
			expect(authClientMock.organization.removeMember).toHaveBeenCalled(),
		);
		expect(screen.getByRole("alertdialog")).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		await waitFor(() =>
			expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
		);
	});
});
