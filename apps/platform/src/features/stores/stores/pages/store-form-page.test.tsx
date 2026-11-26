import { fireEvent, screen, waitFor } from "@testing-library/react";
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
import { StoreFormPage } from "./store-form-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

function api(me: object = STORE_ME.owner, companies = [companyFixture()]) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/companies": () => list(companies),
		"GET /v1/stores/s-1": () => ok(storeFixture()),
		"POST /v1/stores": () => ok(storeFixture({ id: "s-9" })),
		"PATCH /v1/stores/s-1": () => ok(storeFixture()),
		"PUT /v1/stores/.+/opening-hours": () => ok(storeFixture()),
		"GET /v1/geo/cnpj/.+": () => ok(cnpjLookupFixture()),
		"GET /v1/geo/zip/.+": () =>
			ok({
				zipCode: "88015200",
				street: "Avenida Rio Branco",
				complement: null,
				neighborhood: "Centro",
				city: "Florianópolis",
				state: "SC",
			}),
		"POST /v1/uploads/logos": () =>
			ok({ url: "https://cdn/logo.png", key: "logos/1.png" }),
	});
}

const field = (label: string) => screen.getByLabelText(label);

describe("StoreFormPage (new)", () => {
	it("asks for the company first when there is none", async () => {
		api(STORE_ME.owner, []);
		renderWithProviders(<StoreFormPage />);
		expect(
			await screen.findByText(
				"Cadastre a empresa antes de cadastrar uma loja.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Cadastrar empresa" }),
		).toHaveAttribute("href", "/companies/new");
		expect(screen.getByRole("button", { name: "Criar loja" })).toBeDisabled();
	});

	it("validates after leaving a field and shows the brand defaults", async () => {
		api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.click(await screen.findByLabelText("Razão Social*"));
		expect(screen.queryByText("Informe a Razão Social.")).toBeNull();
		await user.tab();
		expect(
			await screen.findByText("Informe a Razão Social."),
		).toBeInTheDocument();
		expect(
			screen.getByRole("textbox", { name: "Cor prevalecente" }),
		).toHaveValue("#078738");
		expect(screen.getByRole("textbox", { name: "Cor secundária" })).toHaveValue(
			"#0bb34b",
		);
		expect(screen.getAllByText("Padrão OfertaHub").length).toBeGreaterThan(0);
		expect(screen.getByText("IMPRIMIR OFERTAS")).toBeInTheDocument();
		await user.type(field("Telefone"), "4833");
		await user.tab();
		expect(
			await screen.findByText("Telefone inválido. Use DDD + número."),
		).toBeInTheDocument();
	});

	it("looks up the CNPJ and fills the identification and address", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		const cnpj = await screen.findByLabelText("CNPJ");
		await user.click(
			screen.getAllByRole("button", { name: /Consultar/ })[0] as HTMLElement,
		);
		expect(
			await screen.findByText("Erro: informe ou consulte o CNPJ."),
		).toBeInTheDocument();
		await user.type(cnpj, "112223");
		await user.tab();
		await user.click(
			screen.getAllByRole("button", { name: /Consultar/ })[0] as HTMLElement,
		);
		expect(
			await screen.findByText("Informe um CNPJ completo."),
		).toBeInTheDocument();
		await user.clear(cnpj);
		await user.type(cnpj, "11222333000181");
		expect(cnpj).toHaveValue("11.222.333/0001-81");
		await user.click(
			screen.getAllByRole("button", { name: /Consultar/ })[0] as HTMLElement,
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"CNPJ consultado. Confira Razão Social e informe o Nome Fantasia da unidade.",
			),
		);
		expect(mock.last("GET", /geo\/cnpj/)?.url.pathname).toBe(
			"/v1/geo/cnpj/11222333000181",
		);
		expect(field("Razão Social*")).toHaveValue("Atacadão Sul LTDA");
		expect(field("Nome Fantasia*")).toHaveValue("Atacadão Sul");
		expect(field("Telefone")).toHaveValue("(48) 3222-1100");
		expect(field("CEP")).toHaveValue("88015-200");
		expect(field("UF")).toHaveValue("SC");
		expect(field("Complemento")).toHaveValue("Sala 2");
	});

	it("tells when the CNPJ is not found or the service is down", async () => {
		const mock = api();
		mock.on("GET /v1/geo/cnpj/.+", () => problem(404, "not_found"));
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.type(await screen.findByLabelText("CNPJ"), "11222333000181");
		const button = screen.getAllByRole("button", {
			name: /Consultar/,
		})[0] as HTMLElement;
		await user.click(button);
		expect(
			await screen.findByText("CNPJ não encontrado na base de consulta."),
		).toBeInTheDocument();
		mock.on("GET /v1/geo/cnpj/.+", () => problem(503, "internal"));
		await user.click(button);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Serviço de consulta de CNPJ indisponível no momento.",
			),
		);
		mock.on("GET /v1/geo/cnpj/.+", () =>
			problem(400, "invalid_input", {
				errors: [{ path: "cnpj", message: "CNPJ deve conter 14 posições." }],
			}),
		);
		await user.click(button);
		expect(
			await screen.findByText("CNPJ deve conter 14 posições."),
		).toBeInTheDocument();
		mock.on("GET /v1/geo/cnpj/.+", () => problem(429, "rate_limited"));
		await user.click(button);
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
	});

	it("fills the address from the CEP", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.click(await screen.findByRole("button", { name: "Buscar CEP" }));
		expect(
			await screen.findByText("Informe um CEP completo."),
		).toBeInTheDocument();
		await user.type(field("CEP"), "88015200");
		await user.tab();
		await waitFor(() =>
			expect(field("Endereço")).toHaveValue("Avenida Rio Branco"),
		);
		expect(field("Cidade")).toHaveValue("Florianópolis");
		expect(field("Bairro")).toHaveValue("Centro");
		mock.on("GET /v1/geo/zip/.+", () => problem(404, "not_found"));
		await user.click(screen.getByRole("button", { name: "Buscar CEP" }));
		expect(await screen.findByText("CEP não encontrado.")).toBeInTheDocument();
		mock.on("GET /v1/geo/zip/.+", () => problem(500, "internal"));
		await user.click(screen.getByRole("button", { name: "Buscar CEP" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("creates the store, then saves the opening hours", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.type(await screen.findByLabelText("Razão Social*"), "Bom LTDA");
		await user.type(field("Nome Fantasia*"), "Loja Norte");
		await user.type(field("WhatsApp"), "48999991234");
		await user.click(screen.getByRole("switch", { name: "Aberto na Domingo" }));
		await user.click(screen.getByRole("button", { name: "Criar loja" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/stores/s-9"),
		);
		expect(mock.last("POST", /\/v1\/stores$/)?.body).toMatchObject({
			companyId: "c-1",
			legalName: "Bom LTDA",
			name: "Loja Norte",
			whatsapp: "48999991234",
			primaryColor: "#078738",
			logoUrl: null,
		});
		const hours = mock.last("PUT", /opening-hours$/);
		expect(hours?.url.pathname).toBe("/v1/stores/s-9/opening-hours");
		const body = hours?.body as { openingHours: { open: boolean }[] };
		expect(body.openingHours[6]).toMatchObject({ weekday: 6, open: true });
		expect(toast.success).toHaveBeenCalledWith("Loja criada.");
	});

	it("blocks closing before opening with the exact message", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.type(await screen.findByLabelText("Razão Social*"), "Bom LTDA");
		await user.type(field("Nome Fantasia*"), "Loja Norte");
		fireEvent.change(field("Fechamento de Segunda"), {
			target: { value: "07:00" },
		});
		await user.click(screen.getByRole("button", { name: "Criar loja" }));
		expect(
			await screen.findByText(
				"Informe abertura anterior ao fechamento para cada dia aberto.",
			),
		).toBeInTheDocument();
		expect(mock.last("POST", /\/v1\/stores$/)).toBeUndefined();
		fireEvent.change(field("Fechamento de Segunda"), {
			target: { value: "19:00" },
		});
		await waitFor(() =>
			expect(
				screen.queryByText(
					"Informe abertura anterior ao fechamento para cada dia aberto.",
				),
			).toBeNull(),
		);
		fireEvent.change(field("Abertura de Segunda"), {
			target: { value: "09:00" },
		});
		expect(field("Abertura de Segunda")).toHaveValue("09:00");
	});

	it("puts server errors on the right field", async () => {
		const mock = api();
		mock.on("POST /v1/stores", () =>
			problem(409, "conflict", {
				errors: [
					{ path: "cnpj", message: "CNPJ já cadastrado em outra loja." },
				],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.type(await screen.findByLabelText("CNPJ"), "11222333000181");
		await user.type(field("Razão Social*"), "Bom LTDA");
		await user.type(field("Nome Fantasia*"), "Loja Norte");
		await user.click(screen.getByRole("button", { name: "Criar loja" }));
		expect(
			await screen.findByText("CNPJ já cadastrado em outra loja."),
		).toBeInTheDocument();
		expect(routerSpy.push).not.toHaveBeenCalled();
		mock.on("POST /v1/stores", () => problem(500, "internal"));
		await user.click(screen.getByRole("button", { name: "Criar loja" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("uploads, previews and removes the logo; edits colors", async () => {
		const mock = api();
		const user = userEvent.setup({ applyAccept: false });
		renderWithProviders(<StoreFormPage />);
		const input = (await screen.findByLabelText(
			"Logo do Totem",
		)) as HTMLInputElement;
		await user.upload(
			input,
			new File(["%PDF"], "doc.pdf", { type: "application/pdf" }),
		);
		expect(
			await screen.findByText("Use uma imagem PNG, JPEG, WebP ou SVG."),
		).toBeInTheDocument();
		await user.upload(
			input,
			new File(["png"], "logo.png", { type: "image/png" }),
		);
		expect(
			await screen.findByRole("button", { name: "Remover logo" }),
		).toBeInTheDocument();
		expect(screen.getByText("Logo da loja")).toBeInTheDocument();
		expect(mock.last("POST", /uploads\/logos$/)).toBeTruthy();
		await user.click(screen.getByRole("button", { name: "Remover logo" }));
		expect(screen.queryByRole("button", { name: "Remover logo" })).toBeNull();

		const hex = screen.getByRole("textbox", { name: "Cor prevalecente" });
		await user.clear(hex);
		await user.type(hex, "ff0000");
		expect(hex).toHaveValue("#ff0000");
		const picker = document.querySelectorAll('input[type="color"]')[1];
		fireEvent.change(picker as Element, { target: { value: "#123456" } });
		expect(screen.getByRole("textbox", { name: "Cor secundária" })).toHaveValue(
			"#123456",
		);
		await user.clear(hex);
		await user.type(hex, "zz");
		await user.tab();
		expect(
			await screen.findByText("Use uma cor no formato #RRGGBB."),
		).toBeInTheDocument();

		mock.on("POST /v1/uploads/logos", () => problem(500, "internal"));
		await user.upload(
			input,
			new File(["png"], "logo.png", { type: "image/png" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		await user.upload(
			input,
			new File([new Uint8Array(3 * 1024 * 1024)], "big.png", {
				type: "image/png",
			}),
		);
		expect(
			await screen.findByText("A logo deve ter até 2 MB."),
		).toBeInTheDocument();
	});

	it("asks before discarding and saves with Ctrl+S", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage />);
		await user.click(await screen.findByRole("button", { name: "Cancelar" }));
		expect(routerSpy.push).toHaveBeenCalledWith("/stores");
		await user.type(field("Razão Social*"), "Bom LTDA");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(
			await screen.findByText("Descartar alterações?"),
		).toBeInTheDocument();
		await user.keyboard("{Escape}");
		await user.type(field("Nome Fantasia*"), "Loja");
		fireEvent.keyDown(window, { key: "s", ctrlKey: true });
		await waitFor(() =>
			expect(mock.last("POST", /\/v1\/stores$/)).toBeTruthy(),
		);
	});

	it("is forbidden without store:create", async () => {
		api(STORE_ME.member);
		renderWithProviders(<StoreFormPage />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});
});

describe("StoreFormPage (edit)", () => {
	it("loads the store and patches it", async () => {
		const mock = api();
		mock.on("GET /v1/stores/s-1", () =>
			ok(storeFixture({ logoUrl: "https://cdn/old.png" })),
		);
		const user = userEvent.setup();
		renderWithProviders(<StoreFormPage storeId="s-1" />);
		const name = await screen.findByLabelText("Nome Fantasia*");
		expect(name).toHaveValue("Mercado Centro");
		expect(field("CNPJ")).toHaveValue("11.222.333/0001-81");
		expect(screen.getByRole("button", { name: "Remover logo" })).toBeVisible();
		await user.clear(name);
		await user.type(name, "Mercado Centro 2");
		await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/stores/s-1"),
		);
		expect(mock.last("PATCH", /s-1$/)?.body).toMatchObject({
			name: "Mercado Centro 2",
			logoUrl: "https://cdn/old.png",
		});
		expect(mock.last("PUT", /opening-hours$/)).toBeTruthy();
		expect(toast.success).toHaveBeenCalledWith("Loja salva.");
	});

	it("keeps an inactive company selectable and shows load errors", async () => {
		const mock = api(STORE_ME.owner, []);
		renderWithProviders(<StoreFormPage storeId="s-1" />);
		expect(await screen.findByLabelText("Nome Fantasia*")).toBeInTheDocument();
		expect(
			screen.getByRole("combobox", { name: "Empresa (Razão Social)" }),
		).toHaveTextContent("Mercado Bom Preço");
		mock.on("GET /v1/stores/s-2", () => problem(404, "not_found"));
		renderWithProviders(<StoreFormPage storeId="s-2" />);
		expect(await screen.findAllByText(/não/i)).not.toHaveLength(0);
	});
});
