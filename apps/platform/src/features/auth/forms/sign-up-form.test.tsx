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
import { SignUpForm } from "./sign-up-form";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

beforeEach(resetAuthClientMock);

async function fillValid() {
	const user = userEvent.setup();
	await user.type(screen.getByLabelText("Nome completo"), "João da Silva");
	await user.type(screen.getByLabelText("Nome do mercado"), "Mercado Central");
	await user.type(screen.getByLabelText("E-mail"), "Joao@Mercado.com.br");
	await user.type(screen.getByLabelText("WhatsApp"), "48999999999");
	await user.type(screen.getByLabelText("Senha"), "Mercado@2026");
	await user.type(screen.getByLabelText("Confirmar senha"), "Mercado@2026");
	await user.click(screen.getByRole("checkbox"));
	return user;
}

const submit = () =>
	screen.getByRole("button", { name: "COMEÇAR MEU TESTE GRÁTIS" });

describe("SignUpForm", () => {
	it("shows the trial texts and keeps the button disabled until valid", async () => {
		renderWithProviders(<SignUpForm />);
		expect(screen.getByText("TESTE GRÁTIS POR 3 DIAS")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Conheça o OfertaHub" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Concordo com o uso dos meus dados para criação da conta, contato comercial e funcionamento do período de teste.",
			),
		).toBeInTheDocument();
		expect(submit()).toBeDisabled();
		await fillValid();
		await waitFor(() => expect(submit()).toBeEnabled());
	});

	it("masks the WhatsApp and validates after blur", async () => {
		renderWithProviders(<SignUpForm />);
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("WhatsApp"), "4899");
		expect(screen.getByLabelText("WhatsApp")).toHaveValue("(48) 99");
		await user.tab();
		expect(
			await screen.findByText("Informe um WhatsApp válido."),
		).toBeInTheDocument();
		await user.type(screen.getByLabelText("Nome completo"), "Ana");
		await user.tab();
		expect(
			await screen.findByText("Informe seu nome completo."),
		).toBeInTheDocument();
	});

	it("creates the user, the market organization and opens the dashboard", async () => {
		renderWithProviders(<SignUpForm />);
		const user = await fillValid();
		await waitFor(() => expect(submit()).toBeEnabled());
		await user.click(submit());
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/dashboard"),
		);
		expect(authClientMock.signUp.email).toHaveBeenCalledWith({
			email: "joao@mercado.com.br",
			password: "Mercado@2026",
			name: "João da Silva",
		});
		expect(authClientMock.organization.create).toHaveBeenCalledWith({
			name: "Mercado Central",
			slug: "mercado-central",
			metadata: { whatsapp: "48999999999" },
		});
		expect(authClientMock.organization.setActive).toHaveBeenCalledWith({
			organizationId: "org-1",
		});
	});

	it("puts the duplicated e-mail error on the e-mail field", async () => {
		authClientMock.signUp.email.mockResolvedValueOnce(
			authFailure("USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL", 422),
		);
		renderWithProviders(<SignUpForm />);
		const user = await fillValid();
		await waitFor(() => expect(submit()).toBeEnabled());
		await user.click(submit());
		expect(
			await screen.findByText("Este e-mail já possui cadastro no OfertaHub."),
		).toBeInTheDocument();
		expect(screen.getByLabelText("E-mail")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(authClientMock.organization.create).not.toHaveBeenCalled();
	});

	it("shows a generic failure and sends to /create-organization when the organization fails", async () => {
		authClientMock.signUp.email.mockResolvedValueOnce(
			authFailure("UNKNOWN", 500),
		);
		renderWithProviders(<SignUpForm />);
		const user = await fillValid();
		await waitFor(() => expect(submit()).toBeEnabled());
		await user.click(submit());
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível criar sua conta.",
		);

		authClientMock.organization.create.mockResolvedValueOnce(
			authFailure("FORBIDDEN", 403),
		);
		await user.click(submit());
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/create-organization"),
		);
	});
});
