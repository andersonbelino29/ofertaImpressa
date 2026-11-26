import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import {
	cnpjLookupFixture,
	companyFixture,
	STORE_ME,
	storeFixture,
} from "../../testing";
import { CompaniesPage } from "./companies-page";
import { CompanyDetailPage } from "./company-detail-page";
import { CompanyFormPage } from "./company-form-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const BOM = companyFixture();
const SUL = companyFixture({
	id: "c-2",
	tradeName: "Atacadão Sul",
	legalName: "Atacadão Sul LTDA",
	cnpj: null,
	status: "inactive",
	storeCount: 0,
});

function api(me: object = STORE_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/companies": (req) =>
			req.url.searchParams.get("cursor") ? list([SUL]) : list([BOM, SUL], "n1"),
		"GET /v1/companies/summary": () => ok({ active: 1, inactive: 1, total: 2 }),
		"GET /v1/stores/summary": () => ok({ active: 3, inactive: 0, total: 3 }),
		"GET /v1/stores": () => list([storeFixture()]),
		"GET /v1/companies/c-1": () => ok(BOM),
		"POST /v1/companies": () => ok(companyFixture({ id: "c-9" })),
		"PATCH /v1/companies/c-1": () => ok(BOM),
		"POST /v1/companies/.+/status": () => ok(BOM),
		"DELETE /v1/companies/c-1": () =>
			problem(409, "conflict", {
				fix: "Inative a empresa: ela tem lojas vinculadas.",
			}),
		"DELETE /v1/companies/c-2": () => new Response(null, { status: 204 }),
		"GET /v1/geo/cnpj/.+": () => ok(cnpjLookupFixture()),
	});
}

async function row(name: string) {
	return (await screen.findByText(name)).closest("tr") as HTMLElement;
}

describe("CompaniesPage", () => {
	it("lists companies with masked CNPJ, contacts and store count", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<CompaniesPage />);
		expect(
			screen.getByRole("heading", { name: "Empresas" }),
		).toBeInTheDocument();
		const bom = await row("Mercado Bom Preço");
		expect(within(bom).getByText("11.222.333/0001-81")).toBeInTheDocument();
		expect(
			within(bom).getByText("contato@bompreco.com.br"),
		).toBeInTheDocument();
		expect(within(bom).getByText("(48) 99999-1234")).toBeInTheDocument();
		expect(within(bom).getByText("2 lojas")).toBeInTheDocument();
		const sul = await row("Atacadão Sul");
		expect(within(sul).getByText("Nenhuma")).toBeInTheDocument();
		expect(within(sul).getByText("Inativa")).toBeInTheDocument();
		expect(await screen.findByText("3 ativas")).toBeInTheDocument();
		await user.type(screen.getByPlaceholderText(/Buscar por nome/), "sul");
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/companies$/)?.url.searchParams.get("search"),
			).toBe("sul"),
		);
	});

	it("shows the fix when a delete conflicts and deletes otherwise", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<CompaniesPage />);
		const bom = await row("Mercado Bom Preço");
		await user.click(
			within(bom).getByRole("button", {
				name: "Mais ações de Mercado Bom Preço",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Não foi possível excluir Mercado Bom Preço.",
				{ description: "Inative a empresa: ela tem lojas vinculadas." },
			),
		);
		const sul = await row("Atacadão Sul");
		await user.click(
			within(sul).getByRole("button", { name: "Mais ações de Atacadão Sul" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Ativar" }));
		await waitFor(() =>
			expect(mock.last("POST", /c-2\/status$/)?.body).toEqual({
				status: "active",
			}),
		);
		await user.click(
			within(sul).getByRole("button", { name: "Mais ações de Atacadão Sul" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Atacadão Sul excluída."),
		);
	});

	it("shows empty, filtered, forbidden and error states", async () => {
		const mock = api(STORE_ME.member);
		mock.on("GET /v1/companies", () => list([]));
		const user = userEvent.setup();
		const view = renderWithProviders(<CompaniesPage />);
		expect(
			await screen.findByText("Nenhuma empresa cadastrada"),
		).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Incluir empresa/ })).toBeNull();
		view.unmount();
		renderWithProviders(<CompaniesPage />, { searchParams: "?status=active" });
		await user.click(
			await screen.findByRole("button", { name: "Limpar filtros" }),
		);
		mock.on("GET /v1/companies", () => problem(500, "internal"));
		mock.on("GET /v1/me", () => ok(STORE_ME.owner));
		const other = renderWithProviders(<CompaniesPage />);
		expect(
			await within(other.container).findByRole("button", {
				name: /Tentar novamente/,
			}),
		).toBeInTheDocument();
	});

	it("is forbidden without company:read", async () => {
		api(STORE_ME.none);
		renderWithProviders(<CompaniesPage />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});
});

describe("CompanyFormPage", () => {
	it("requires e-mail and WhatsApp after blur", async () => {
		api();
		const user = userEvent.setup();
		renderWithProviders(<CompanyFormPage />);
		await user.click(await screen.findByLabelText("E-mail*"));
		await user.tab();
		expect(await screen.findByText("Informe o e-mail.")).toBeInTheDocument();
		await user.click(screen.getByLabelText("WhatsApp*"));
		await user.tab();
		expect(await screen.findByText("Informe o WhatsApp.")).toBeInTheDocument();
	});

	it("looks up the CNPJ and creates the company", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<CompanyFormPage />);
		await user.type(await screen.findByLabelText("CNPJ"), "11222333000181");
		await user.click(
			screen.getAllByRole("button", { name: /Consultar/ })[0] as HTMLElement,
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"CNPJ consultado. Preencha obrigatoriamente E-mail e WhatsApp.",
			),
		);
		expect(screen.getByLabelText("Nome Fantasia*")).toHaveValue("Atacadão Sul");
		expect(screen.getByLabelText("Razão Social*")).toHaveValue(
			"Atacadão Sul LTDA",
		);
		expect(screen.getByLabelText("E-mail*")).toHaveValue(
			"fiscal@atacadaosul.com.br",
		);
		await user.type(screen.getByLabelText("WhatsApp*"), "48999991234");
		await user.click(screen.getByRole("button", { name: "Salvar empresa" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/companies/c-9"),
		);
		expect(mock.last("POST", /companies$/)?.body).toMatchObject({
			cnpj: "11222333000181",
			tradeName: "Atacadão Sul",
			email: "fiscal@atacadaosul.com.br",
			whatsapp: "48999991234",
			state: "SC",
		});
		expect(toast.success).toHaveBeenCalledWith("Empresa criada.");
	});

	it("puts server errors on the field and toasts the rest", async () => {
		const mock = api();
		mock.on("POST /v1/companies", () =>
			problem(409, "conflict", {
				errors: [{ path: "cnpj", message: "CNPJ já cadastrado." }],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<CompanyFormPage />);
		await user.type(await screen.findByLabelText("CNPJ"), "11222333000181");
		await user.type(screen.getByLabelText("Nome Fantasia*"), "Bom");
		await user.type(screen.getByLabelText("Razão Social*"), "Bom LTDA");
		await user.type(screen.getByLabelText("E-mail*"), "a@b.com.br");
		await user.type(screen.getByLabelText("WhatsApp*"), "48999991234");
		await user.click(screen.getByRole("button", { name: "Salvar empresa" }));
		expect(await screen.findByText("CNPJ já cadastrado.")).toBeInTheDocument();
		mock.on("POST /v1/companies", () => problem(500, "internal"));
		fireEvent.keyDown(window, { key: "s", metaKey: true });
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(
			await screen.findByText("Descartar alterações?"),
		).toBeInTheDocument();
	});

	it("edits a company", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<CompanyFormPage companyId="c-1" />);
		const name = await screen.findByLabelText("Nome Fantasia*");
		expect(name).toHaveValue("Mercado Bom Preço");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(routerSpy.push).toHaveBeenCalledWith("/companies/c-1");
		await user.type(name, " 2");
		await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
		await waitFor(() =>
			expect(mock.last("PATCH", /c-1$/)?.body).toMatchObject({
				tradeName: "Mercado Bom Preço 2",
			}),
		);
		expect(toast.success).toHaveBeenCalledWith("Empresa salva.");
	});

	it("shows forbidden and load errors", async () => {
		const mock = api(STORE_ME.member);
		const view = renderWithProviders(<CompanyFormPage />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
		view.unmount();
		mock.on("GET /v1/me", () => ok(STORE_ME.owner));
		mock.on("GET /v1/companies/c-3", () => problem(404, "not_found"));
		renderWithProviders(<CompanyFormPage companyId="c-3" />);
		expect(
			await screen.findByRole("button", { name: /Tentar novamente/ }),
		).toBeInTheDocument();
	});
});

describe("CompanyDetailPage", () => {
	it("shows the company with its stores and actions", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<CompanyDetailPage companyId="c-1" />);
		expect(
			await screen.findByRole("heading", { name: "Mercado Bom Preço" }),
		).toBeInTheDocument();
		expect(screen.getByText("11.222.333/0001-81")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "contato@bompreco.com.br" }),
		).toHaveAttribute("href", "mailto:contato@bompreco.com.br");
		expect(
			await screen.findByRole("link", { name: /Mercado Centro/ }),
		).toHaveAttribute("href", "/stores/s-1");
		expect(
			mock.last("GET", /\/v1\/stores$/)?.url.searchParams.get("companyId"),
		).toBe("c-1");
		await user.click(screen.getByRole("button", { name: /Inativar/ }));
		await waitFor(() =>
			expect(mock.last("POST", /status$/)?.body).toEqual({
				status: "inactive",
			}),
		);
		mock.on(
			"DELETE /v1/companies/c-1",
			() => new Response(null, { status: 204 }),
		);
		await user.click(screen.getByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/companies"),
		);
	});

	it("handles no stores, errors and permissions", async () => {
		const mock = api(STORE_ME.member);
		mock.on("GET /v1/stores", () => list([]));
		mock.on("POST /v1/companies/.+/status", () => problem(500, "internal"));
		const view = renderWithProviders(<CompanyDetailPage companyId="c-1" />);
		expect(
			await screen.findByText("Nenhuma loja vinculada a esta empresa."),
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
		view.unmount();
		mock.on("GET /v1/me", () => ok(STORE_ME.owner));
		mock.on("DELETE /v1/companies/c-1", () => problem(500, "internal"));
		const user = userEvent.setup();
		const owner = renderWithProviders(<CompanyDetailPage companyId="c-1" />);
		await user.click(await screen.findByRole("button", { name: /Inativar/ }));
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
		await user.click(screen.getByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
		owner.unmount();
		mock.on("GET /v1/companies/c-5", () => problem(404, "not_found"));
		const missing = renderWithProviders(<CompanyDetailPage companyId="c-5" />);
		expect(
			await screen.findByRole("button", { name: /Tentar novamente/ }),
		).toBeInTheDocument();
		missing.unmount();
		mock.on("GET /v1/me", () => ok(STORE_ME.none));
		renderWithProviders(<CompanyDetailPage companyId="c-1" />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});
});
