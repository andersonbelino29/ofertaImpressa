import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { RESET_REDIRECT_MS, ResetPasswordForm } from "./reset-password-form";

const search = vi.hoisted(() => ({ value: "token=abc" }));
vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(search.value),
}));
vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(() => {
	resetAuthClientMock();
	search.value = "token=abc";
});

async function submit(password: string, confirm: string) {
	const user = userEvent.setup();
	await user.type(screen.getByLabelText("Nova senha"), password);
	await user.type(screen.getByLabelText("Repita a nova senha"), confirm);
	await user.click(screen.getByRole("button", { name: "SALVAR NOVA SENHA" }));
}

describe("ResetPasswordForm", () => {
	it("saves, shows Senha alterada! and goes to the login", async () => {
		renderWithProviders(<ResetPasswordForm />);
		expect(screen.getByText("RECUPERAÇÃO DE ACESSO")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Crie uma nova senha" }),
		).toBeInTheDocument();
		await submit("Mercado@2026", "Mercado@2026");
		expect(
			await screen.findByRole("heading", { name: "Senha alterada!" }),
		).toBeInTheDocument();
		expect(authClientMock.resetPassword).toHaveBeenCalledWith({
			newPassword: "Mercado@2026",
			token: "abc",
		});
		expect(routerSpy.push).not.toHaveBeenCalled();
		await waitFor(() => expect(routerSpy.push).toHaveBeenCalledWith("/login"), {
			timeout: RESET_REDIRECT_MS + 2000,
		});
	});

	it("validates the confirmation and shows the server failure", async () => {
		authClientMock.resetPassword.mockResolvedValueOnce(
			authFailure("INVALID_TOKEN"),
		);
		renderWithProviders(<ResetPasswordForm />);
		await submit("Mercado@2026", "Outra@20266");
		expect(
			await screen.findByText("As duas senhas não são iguais."),
		).toBeInTheDocument();
		const user = userEvent.setup();
		await user.clear(screen.getByLabelText("Repita a nova senha"));
		await user.type(
			screen.getByLabelText("Repita a nova senha"),
			"Mercado@2026",
		);
		await user.click(screen.getByRole("button", { name: "SALVAR NOVA SENHA" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível redefinir sua senha. Solicite um novo link de recuperação.",
		);
	});

	it("asks for a new link without a token or with an error", () => {
		search.value = "error=INVALID_TOKEN&token=abc";
		renderWithProviders(<ResetPasswordForm />);
		expect(
			screen.getByRole("heading", { name: "Link de recuperação inválido" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "SOLICITAR NOVO LINK" }),
		).toHaveAttribute("href", "/forgot-password");
	});
});
