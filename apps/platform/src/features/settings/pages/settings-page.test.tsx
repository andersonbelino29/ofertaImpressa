import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { UrlUpdateEvent } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { list, ME, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { SettingsPage } from "./settings-page";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

const OWNER = {
	...ME.owner,
	permissions: {
		company: ["create", "read", "update", "delete"],
		store: ["create", "read", "update", "delete"],
		member: ["read"],
	},
};

const STORES = [
	{
		id: "s1",
		name: "Loja Centro",
		city: "Florianópolis",
		state: "SC",
		primaryColor: "#078738",
	},
	{
		id: "s2",
		name: "Loja Bairro",
		city: null,
		state: null,
		logoUrl: "https://x/logo.png",
	},
];

const COMPANY = {
	id: "c1",
	tradeName: "Mercado Central",
	legalName: "Mercado Central LTDA",
	cnpj: "11222333000181",
	email: "contato@central.com.br",
	whatsapp: "48999999999",
	phone: null,
};

function setup(overrides: NonNullable<Parameters<typeof mockFetch>[0]> = {}) {
	return mockFetch({
		"GET /v1/me": () => ok(OWNER),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/companies": () => list([COMPANY]),
		"PATCH /v1/companies/c1": () => ok(COMPANY),
		"GET /v1/stores/s[12]": () => ok({ id: "s1", openingHours: null }),
		"PUT /v1/stores/s[12]/opening-hours": () => ok({ id: "s1" }),
		"GET /v1/integrations/status": () =>
			ok({
				ai: { configured: true, provider: "gemini", model: null },
				erpImport: "files",
				messaging: "simulated",
			}),
		"GET /v1/organization/members": () =>
			list([
				{
					id: "m1",
					role: "owner",
					createdAt: "2026-01-01T00:00:00.000Z",
					user: { id: "u-1", name: "Ana Souza", email: "ana@x.com" },
				},
			]),
		...overrides,
	});
}

function render(
	searchParams = "",
	onUrlUpdate?: (event: UrlUpdateEvent) => void,
) {
	return renderWithProviders(<SettingsPage />, { searchParams, onUrlUpdate });
}

beforeEach(resetAuthClientMock);

describe("SettingsPage header and tabs", () => {
	it("shows the header, the reference store and the 7 tabs; tab goes to the URL", async () => {
		setup();
		const onUrlUpdate = vi.fn();
		render("", onUrlUpdate);
		expect(screen.getByText("PREFERÊNCIAS DA OPERAÇÃO")).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "Configurações" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Organize sua empresa e personalize cada ponto de contato.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("combobox", { name: "Loja de referência" }),
		).toBeInTheDocument();
		const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
		expect(tabs).toEqual([
			"Geral",
			"Totens",
			"Marketing",
			"Usuários",
			"Integrações",
			"Segurança",
			"Planos",
		]);
		const user = userEvent.setup();
		await user.click(screen.getByRole("tab", { name: "Integrações" }));
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenCalledWith(
				expect.objectContaining({ queryString: "?tab=integrations" }),
			),
		);
	});

	it("opens Totens, Marketing and Planos with their links", async () => {
		setup();
		const first = render("?tab=kiosks");
		expect(
			await screen.findByRole("link", { name: /Abrir Totens/ }),
		).toHaveAttribute("href", "/kiosks");
		first.unmount();
		const second = render("?tab=marketing");
		expect(
			screen.getByRole("link", { name: /Abrir campanhas/ }),
		).toHaveAttribute("href", "/message-campaigns");
		expect(screen.getByText("Consentimento")).toBeInTheDocument();
		second.unmount();
		render("?tab=plans");
		expect(screen.getByRole("tab", { name: "Planos" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
	});
});

describe("Geral", () => {
	it("loads the company, validates and saves digits only", async () => {
		const fetch = setup();
		render();
		const name = await screen.findByLabelText("Nome da empresa");
		expect(name).toHaveValue("Mercado Central");
		expect(screen.getByLabelText("CNPJ")).toHaveValue("11.222.333/0001-81");
		const user = userEvent.setup();
		await user.clear(screen.getByLabelText("WhatsApp"));
		await user.tab();
		expect(
			await screen.findByText("E-mail e WhatsApp são obrigatórios."),
		).toBeInTheDocument();
		await user.type(screen.getByLabelText("WhatsApp"), "48988887777");
		await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
		await waitFor(() =>
			expect(fetch.last("PATCH", /companies/)?.body).toMatchObject({
				whatsapp: "48988887777",
				cnpj: "11222333000181",
				phone: null,
			}),
		);
	});

	it("puts the server field error on the right field", async () => {
		setup({
			"PATCH /v1/companies/c1": () =>
				problem(400, "invalid_input", {
					errors: [
						{ path: "cnpj", message: "CNPJ já cadastrado.", code: "taken" },
					],
				}),
		});
		render();
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Salvar alterações" }),
		);
		expect(await screen.findByText("CNPJ já cadastrado.")).toBeInTheDocument();
	});

	it("links to the company registration when there is none", async () => {
		setup({
			"GET /v1/companies": () => list([]),
			"GET /v1/stores": () => list([]),
		});
		render();
		expect(
			await screen.findByRole("link", { name: /Cadastrar empresa/ }),
		).toHaveAttribute("href", "/companies/new");
		expect(
			await screen.findByText("Cadastre uma loja para começar."),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Cadastre uma loja para definir o horário de funcionamento.",
			),
		).toBeInTheDocument();
	});

	it("lists the stores and edits the hours of the reference store", async () => {
		const fetch = setup();
		render("?store=s2");
		expect(await screen.findByText("Loja Centro")).toBeInTheDocument();
		expect(screen.getByText("Florianópolis · SC")).toBeInTheDocument();
		expect(screen.getByText("Endereço não informado")).toBeInTheDocument();
		const from = await screen.findByLabelText("Segunda: abertura");
		const user = userEvent.setup();
		await user.clear(from);
		await user.type(from, "21:00");
		await user.click(screen.getByRole("button", { name: "Salvar horários" }));
		expect(
			await screen.findByText(
				"Informe abertura anterior ao fechamento para cada dia aberto.",
			),
		).toBeInTheDocument();
		await user.click(screen.getByLabelText("Segunda: aberto"));
		expect(screen.getByLabelText("Segunda: abertura")).toBeDisabled();
		await user.click(screen.getByRole("button", { name: "Salvar horários" }));
		await waitFor(() =>
			expect(fetch.last("PUT", /opening-hours/)).toBeTruthy(),
		);
		const body = fetch.last("PUT", /opening-hours/)?.body as {
			openingHours: { open: boolean }[];
		};
		expect(fetch.last("PUT", /opening-hours/)?.url.pathname).toBe(
			"/v1/stores/s2/opening-hours",
		);
		expect(body.openingHours).toHaveLength(7);
		expect(body.openingHours[0]?.open).toBe(false);
	});

	it("switches to Marketing from the shortcut", async () => {
		setup();
		const onUrlUpdate = vi.fn();
		render("", onUrlUpdate);
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: /Configurar marketing/ }),
		);
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenCalledWith(
				expect.objectContaining({ queryString: "?tab=marketing" }),
			),
		);
	});

	it("is read-only without update permissions and shows load errors", async () => {
		setup({
			"GET /v1/me": () =>
				ok({
					...ME.member,
					permissions: { company: ["read"], store: ["read"] },
				}),
			"GET /v1/companies": () => problem(500, "internal"),
			"GET /v1/stores/s[12]": () => problem(500, "internal"),
		});
		render();
		expect(
			await screen.findByText("Não foi possível carregar os dados da empresa."),
		).toBeInTheDocument();
		expect(
			await screen.findByText("Não foi possível carregar os horários da loja."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Salvar horários" }),
		).not.toBeInTheDocument();
	});
});

describe("Integrações", () => {
	it("shows the AI status and the three cards", async () => {
		setup();
		render("?tab=integrations");
		expect(await screen.findByText("Chave configurada")).toBeInTheDocument();
		expect(screen.getByText("Gemini · Seleção automática")).toBeInTheDocument();
		expect(screen.getByText("Importação de arquivos")).toBeInTheDocument();
		expect(screen.getByText("Envio externo não conectado")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Importar promoções/ }),
		).toHaveAttribute("href", "/promotions/import");
		const user = userEvent.setup();
		await user.click(
			screen.getByRole("button", { name: "Verificar configuração" }),
		);
	});

	it("says when the key is missing or the status fails", async () => {
		setup({
			"GET /v1/integrations/status": () =>
				ok({
					ai: { configured: false, provider: "none", model: null },
					erpImport: "files",
					messaging: "simulated",
				}),
		});
		const first = render("?tab=integrations");
		expect(
			await screen.findByText("Configuração pendente"),
		).toBeInTheDocument();
		first.unmount();
		setup({ "GET /v1/integrations/status": () => problem(500, "internal") });
		render("?tab=integrations");
		expect(
			await screen.findByText(
				"Não foi possível consultar a configuração da IA.",
			),
		).toBeInTheDocument();
	});
});

describe("Usuários", () => {
	it("updates the display name and summarizes the team", async () => {
		setup();
		render("?tab=users");
		expect(await screen.findByText("Conta atual")).toBeInTheDocument();
		expect(screen.getByText("ana@mercado.com.br")).toBeInTheDocument();
		expect(
			await screen.findByText("1 pessoa com acesso ao mercado."),
		).toBeInTheDocument();
		const user = userEvent.setup();
		const name = screen.getByLabelText("Nome de exibição");
		await user.clear(name);
		await user.click(screen.getByRole("button", { name: "Salvar perfil" }));
		expect(await screen.findByText("Informe seu nome.")).toBeInTheDocument();
		await user.type(name, "Ana Paula");
		await user.click(screen.getByRole("button", { name: "Salvar perfil" }));
		await waitFor(() =>
			expect(authClientMock.updateUser).toHaveBeenCalledWith({
				name: "Ana Paula",
			}),
		);
		authClientMock.updateUser.mockResolvedValueOnce(authFailure("X", 500));
		await user.click(screen.getByRole("button", { name: "Salvar perfil" }));
		await waitFor(() =>
			expect(authClientMock.updateUser).toHaveBeenCalledTimes(2),
		);
	});
});

describe("Segurança", () => {
	it("changes the password, with the wrong current password on its field", async () => {
		authClientMock.changePassword
			.mockResolvedValueOnce(authFailure("INVALID_PASSWORD"))
			.mockResolvedValueOnce({ data: {}, error: null });
		setup();
		render("?tab=security");
		expect(screen.getByText("Conta: ana@mercado.com.br")).toBeInTheDocument();
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Senha atual"), "Antiga@2025");
		await user.type(screen.getByLabelText("Nova senha"), "Mercado@2026");
		await user.type(screen.getByLabelText("Confirmar senha"), "Mercado@2026");
		await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
		expect(
			await screen.findByText("A senha atual está incorreta."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
		await waitFor(() =>
			expect(authClientMock.changePassword).toHaveBeenCalledTimes(2),
		);
		expect(authClientMock.changePassword).toHaveBeenLastCalledWith({
			currentPassword: "Antiga@2025",
			newPassword: "Mercado@2026",
			revokeOtherSessions: true,
		});
		await waitFor(() =>
			expect(screen.getByLabelText("Senha atual")).toHaveValue(""),
		);
	});

	it("lists sessions and ends the other ones", async () => {
		authClientMock.listSessions.mockResolvedValue({
			data: [
				{
					id: "s-1",
					token: "tok-1",
					userAgent: "Mozilla/5.0 (Windows) Chrome/1",
					ipAddress: "10.0.0.1",
					createdAt: "2026-11-01T12:00:00Z",
				},
				{
					id: "s-2",
					token: "tok-2",
					userAgent: null,
					createdAt: "2026-11-02T12:00:00Z",
				},
			],
			error: null,
		});
		setup();
		render("?tab=security");
		expect(await screen.findByText("Chrome · Windows")).toBeInTheDocument();
		expect(screen.getByText("Esta sessão")).toBeInTheDocument();
		expect(screen.getByText("Dispositivo desconhecido")).toBeInTheDocument();
		const user = userEvent.setup();
		await user.click(
			screen.getByRole("button", { name: "Encerrar outras sessões" }),
		);
		await waitFor(() =>
			expect(authClientMock.revokeOtherSessions).toHaveBeenCalled(),
		);
	});

	it("shows other password failures as a toast and session errors", async () => {
		authClientMock.changePassword.mockResolvedValueOnce(authFailure("X", 429));
		authClientMock.listSessions.mockResolvedValue(authFailure("X", 500));
		setup();
		render("?tab=security");
		expect(
			await screen.findByText("Não foi possível carregar as sessões."),
		).toBeInTheDocument();
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Senha atual"), "Antiga@2025");
		await user.type(screen.getByLabelText("Nova senha"), "Mercado@2026");
		await user.type(screen.getByLabelText("Confirmar senha"), "Mercado@2026");
		await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
		await waitFor(() =>
			expect(authClientMock.changePassword).toHaveBeenCalled(),
		);
		expect(
			within(document.body).queryByText("Senha alterada."),
		).not.toBeInTheDocument();
	});
});
