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
import { SignInForm, safeCallbackUrl } from "./sign-in-form";

const search = vi.hoisted(() => ({ value: "" }));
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
	search.value = "";
});

async function fill(email: string, password: string) {
	const user = userEvent.setup();
	await user.type(screen.getByLabelText("E-mail"), email);
	await user.type(screen.getByLabelText("Senha"), password);
	await user.click(screen.getByRole("button", { name: "ENTRAR" }));
	return user;
}

describe("SignInForm", () => {
	it("shows the MVP texts and links", () => {
		renderWithProviders(<SignInForm />);
		expect(
			screen.getByRole("heading", { name: "Acesse sua conta" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Entre para gerenciar promoções, clientes, lojas e seus Totens.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Esqueci minha senha" }),
		).toHaveAttribute("href", "/forgot-password");
		expect(
			screen.getByRole("link", { name: "Teste grátis por 30 dias" }),
		).toHaveAttribute("href", "/register");
	});

	it("validates after blur", async () => {
		renderWithProviders(<SignInForm />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("E-mail"), "ana");
		await user.tab();
		expect(
			await screen.findByText("Informe um e-mail válido."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "ENTRAR" }));
		expect(await screen.findByText("Informe sua senha.")).toBeInTheDocument();
		expect(authClientMock.signIn.email).not.toHaveBeenCalled();
	});

	it("says the e-mail or password is wrong", async () => {
		authClientMock.signIn.email.mockResolvedValueOnce(
			authFailure("INVALID_EMAIL_OR_PASSWORD", 401),
		);
		renderWithProviders(<SignInForm />);
		await fill("ana@mercado.com.br", "errada");
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"E-mail ou senha inválidos.",
		);
		expect(routerSpy.push).not.toHaveBeenCalled();
	});

	it("signs in with the e-mail lowercased and sends to market selection", async () => {
		search.value = "callbackUrl=/stores";
		renderWithProviders(<SignInForm />);
		await fill("  Ana@Mercado.com.br", "Mercado@2026");
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith(
				"/select-organization?callbackUrl=%2Fstores",
			),
		);
		expect(authClientMock.signIn.email).toHaveBeenCalledWith({
			email: "ana@mercado.com.br",
			password: "Mercado@2026",
		});
	});

	it("only follows same-site callbacks", () => {
		expect(safeCallbackUrl("/stores")).toBe("/stores");
		expect(safeCallbackUrl("//evil.com")).toBeNull();
		expect(safeCallbackUrl("https://evil.com")).toBeNull();
		expect(safeCallbackUrl(null)).toBeNull();
	});
});
