import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { SysmoCard } from "./sysmo-card";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const STORE_A = "0190a000-0000-7000-8000-0000000000a1";
const STORE_B = "0190a000-0000-7000-8000-0000000000b2";
const STORES = [
	{ id: STORE_A, name: "Centro" },
	{ id: STORE_B, name: "Bairro" },
];

const SAVED = {
	provider: "sysmo",
	baseUrl: "https://erp.example.com/api",
	username: "user",
	partnerKey: "sysmo",
	enabled: true,
	hasPassword: true,
	storeCodes: [{ storeId: STORE_A, code: "1" }],
	updatedAt: "2026-11-17T12:00:00.000Z",
};

function setup(routes: NonNullable<Parameters<typeof mockFetch>[0]> = {}) {
	const api = mockFetch({
		"GET /v1/stores": () => list(STORES),
		"GET /v1/promotions/erp/connection": () => ok(null),
		"PUT /v1/promotions/erp/connection": () => ok(SAVED),
		"POST /v1/promotions/erp/connection/test": () =>
			ok({ message: "Conexão com o Sysmo funcionando." }),
		...routes,
	});
	renderWithProviders(<SysmoCard canEdit />);
	return api;
}

describe("SysmoCard", () => {
	beforeEach(() => {
		toast.success.mockClear();
		toast.error.mockClear();
	});

	it("validates after blur and saves the first connection", async () => {
		const api = setup();
		expect(await screen.findByText("Não configurada")).toBeInTheDocument();
		const url = screen.getByLabelText("URL da API");
		await userEvent.type(url, "erp");
		await userEvent.tab();
		expect(
			screen.getByText("Informe a URL da API do Sysmo (https://…)."),
		).toBeInTheDocument();

		await userEvent.clear(url);
		await userEvent.type(url, "https://erp.example.com/api/");
		await userEvent.type(screen.getByLabelText("Usuário"), "user");
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar integração" }),
		);
		expect(screen.getByText("Informe a senha da API.")).toBeInTheDocument();
		expect(api.requests.some((r) => r.method === "PUT")).toBe(false);

		await userEvent.type(screen.getByLabelText("Senha"), "s3nha@");
		await userEvent.type(
			await screen.findByLabelText("Código da empresa — Centro"),
			"1",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar integração" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Integração com o Sysmo salva.",
			),
		);
		expect(api.last("PUT", /connection$/)?.body).toEqual({
			baseUrl: "https://erp.example.com/api/",
			username: "user",
			password: "s3nha@",
			partnerKey: "sysmo",
			enabled: true,
			storeCodes: [{ storeId: STORE_A, code: "1" }],
		});
		expect(await screen.findByText("Ativa")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Buscar promoções/ }),
		).toHaveAttribute("href", "/promotions/import-sysmo");
	});

	it("loads the saved connection, keeps the password and tests it", async () => {
		const api = setup({ "GET /v1/promotions/erp/connection": () => ok(SAVED) });
		expect(
			await screen.findByDisplayValue("https://erp.example.com/api"),
		).toBeInTheDocument();
		expect(
			screen.getByText("Senha salva. Deixe em branco para manter."),
		).toBeInTheDocument();
		expect(
			await screen.findByLabelText("Código da empresa — Centro"),
		).toHaveValue("1");
		await userEvent.click(screen.getByRole("switch"));
		await userEvent.click(
			screen.getByRole("button", { name: "Testar conexão" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Conexão com o Sysmo funcionando.",
			),
		);
		expect(api.last("POST", /test$/)?.body).toMatchObject({
			password: "",
			enabled: false,
		});
	});

	it("does not test with missing fields", async () => {
		const api = setup();
		await userEvent.click(
			await screen.findByRole("button", { name: "Testar conexão" }),
		);
		expect(screen.getByText("Informe o usuário da API.")).toBeInTheDocument();
		expect(api.requests.some((r) => r.url.pathname.endsWith("/test"))).toBe(
			false,
		);
	});

	it("puts the server error on the store and shows a test failure", async () => {
		setup({
			"GET /v1/promotions/erp/connection": () => ok(SAVED),
			"PUT /v1/promotions/erp/connection": () =>
				problem(400, "invalid_input", {
					errors: [
						{
							path: "storeCodes.0.storeId",
							message: "Loja não encontrada ou inativa.",
						},
					],
				}),
			"POST /v1/promotions/erp/connection/test": () =>
				problem(422, "erp_unauthorized", {
					fix: "Usuário ou senha da API do Sysmo inválidos.",
				}),
		});
		await screen.findByLabelText("Código da empresa — Centro");
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar integração" }),
		);
		expect(
			await screen.findByText("Loja não encontrada ou inativa."),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Testar conexão" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("shows a load failure", async () => {
		setup({
			"GET /v1/promotions/erp/connection": () => problem(500, "internal"),
		});
		expect(
			await screen.findByText(
				"Não foi possível carregar a integração com o Sysmo.",
			),
		).toBeInTheDocument();
	});

	it("tells members that only owners and admins configure it", async () => {
		const api = mockFetch({});
		renderWithProviders(<SysmoCard canEdit={false} />);
		expect(
			screen.getByText(
				"Somente proprietários e administradores configuram a integração.",
			),
		).toBeInTheDocument();
		expect(api.requests).toHaveLength(0);
	});
});
