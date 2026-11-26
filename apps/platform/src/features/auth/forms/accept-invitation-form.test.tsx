import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { AcceptInvitationForm } from "./accept-invitation-form";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);
const push = vi.fn();
vi.mock("@/i18n/navigation", () => ({
	useRouter: () => ({ push }),
	Link: ({ children, href }: { children: React.ReactNode; href: unknown }) => (
		<a href={JSON.stringify(href)}>{children}</a>
	),
}));

beforeEach(() => {
	resetAuthClientMock();
	push.mockReset();
});

describe("AcceptInvitationForm", () => {
	it("accepts, activates the organization and goes to the panel", async () => {
		renderWithProviders(<AcceptInvitationForm invitationId="inv-1" />);
		await userEvent.click(
			screen.getByRole("button", { name: "ACEITAR CONVITE" }),
		);
		expect(authClientMock.organization.acceptInvitation).toHaveBeenCalledWith({
			invitationId: "inv-1",
		});
		expect(authClientMock.organization.setActive).toHaveBeenCalledWith({
			organizationId: "org-1",
		});
		await userEvent.click(
			await screen.findByRole("button", { name: "IR PARA O PAINEL" }),
		);
		expect(push).toHaveBeenCalledWith("/dashboard");
	});

	it("shows the error when the invitation is invalid, and can decline", async () => {
		authClientMock.organization.acceptInvitation.mockResolvedValue(
			authFailure("INVITATION_NOT_FOUND"),
		);
		renderWithProviders(<AcceptInvitationForm invitationId="inv-1" />);
		await userEvent.click(
			screen.getByRole("button", { name: "ACEITAR CONVITE" }),
		);
		expect(await screen.findByRole("alert")).toHaveTextContent("expirado");
		await userEvent.click(screen.getByRole("button", { name: "Recusar" }));
		await waitFor(() =>
			expect(screen.getByText("Convite recusado.")).toBeInTheDocument(),
		);
	});

	it("asks to sign in when there is no session", () => {
		authClientMock.useSession.mockReturnValue({ data: null, isPending: false });
		renderWithProviders(<AcceptInvitationForm invitationId="inv-1" />);
		expect(screen.getByText("Entrar").closest("a")).toHaveAttribute(
			"href",
			expect.stringContaining("/accept-invitation/inv-1"),
		);
		expect(screen.getByText("Criar conta")).toBeInTheDocument();
	});
});
