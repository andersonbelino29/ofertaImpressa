import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { ForgotPasswordForm } from "./forgot-password-form";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

describe("ForgotPasswordForm", () => {
	it("sends the link and shows where it went", async () => {
		renderWithProviders(<ForgotPasswordForm />);
		expect(
			screen.getByRole("heading", { name: "Recuperar senha" }),
		).toBeInTheDocument();
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("E-mail"), "Ana@Mercado.com.br");
		await user.click(
			screen.getByRole("button", { name: "ENVIAR LINK DE RECUPERAÇÃO" }),
		);
		expect(
			await screen.findByRole("heading", { name: "Confira seu e-mail" }),
		).toBeInTheDocument();
		expect(screen.getByText("ana@mercado.com.br")).toBeInTheDocument();
		expect(authClientMock.requestPasswordReset).toHaveBeenCalledWith({
			email: "ana@mercado.com.br",
			redirectTo: `${window.location.origin}/reset-password`,
		});
		expect(
			screen.getByRole("link", { name: "Voltar para o login" }),
		).toHaveAttribute("href", "/login");
	});

	it("validates the e-mail and shows the server error", async () => {
		authClientMock.requestPasswordReset.mockResolvedValueOnce(
			authFailure("RESET_PASSWORD_DISABLED"),
		);
		renderWithProviders(<ForgotPasswordForm />);
		const user = userEvent.setup();
		await user.click(
			screen.getByRole("button", { name: "ENVIAR LINK DE RECUPERAÇÃO" }),
		);
		expect(
			await screen.findByText("Informe um e-mail válido."),
		).toBeInTheDocument();
		await user.type(screen.getByLabelText("E-mail"), "ana@mercado.com.br");
		await user.click(
			screen.getByRole("button", { name: "ENVIAR LINK DE RECUPERAÇÃO" }),
		);
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"A recuperação de senha ainda não está disponível.",
		);
	});
});
