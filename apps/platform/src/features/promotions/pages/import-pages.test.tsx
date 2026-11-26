import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { PROMO_ME, promotion, STORE_A, STORE_B, STORES } from "../testing";
import { ImportReportPage } from "./import-report-page";
import { ImportSpreadsheetPage } from "./import-spreadsheet-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const imported = {
	sku: "1001",
	originalDescription: "PIC BOV RESF KG",
	description: "Picanha Bovina Resfriada",
	category: "acougue",
	priceCents: 7990,
	unit: "KG",
};

const csv = () =>
	new File(["CODIGO;DESCRICAO\n1;A"], "ofertas.csv", { type: "text/csv" });
const pdf = () =>
	new File(["%PDF"], "relatorio.pdf", { type: "application/pdf" });

const pickStores = async (label: string, names: string[]) => {
	await userEvent.click(screen.getByRole("button", { name: label }));
	for (const name of names)
		await userEvent.click(await screen.findByText(name));
	await userEvent.keyboard("{Escape}");
};

describe("ImportSpreadsheetPage", () => {
	beforeEach(() => toast.success.mockClear());

	function setup(result: object | (() => Response)) {
		const api = mockFetch({
			"GET /v1/me": () => ok(PROMO_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"POST /v1/promotions/imports/spreadsheet":
				typeof result === "function"
					? (result as () => Response)
					: () => ok(result),
			"POST /v1/promotions": () =>
				ok({ promotions: [promotion()], message: "ok" }),
		});
		renderWithProviders(<ImportSpreadsheetPage />);
		return api;
	}

	it("uploads, reviews the items and publishes as spreadsheet", async () => {
		const api = setup({
			items: [imported],
			provider: "gemini",
			model: "gemini-flash",
			warning: null,
		});
		expect(
			screen.getByRole("link", { name: /Baixar planilha modelo/ }),
		).toBeInTheDocument();
		await userEvent.upload(
			await screen.findByLabelText("Selecionar planilha"),
			csv(),
		);
		expect(
			await screen.findByText(
				"IA concluída com gemini-flash. Pronto para conferência.",
			),
		).toBeInTheDocument();
		expect(
			screen.getByText("Importar oferta via planilha", { selector: "h2" }),
		).toBeInTheDocument();
		expect(screen.getByLabelText("Descrição OfertaHub 1")).toHaveValue(
			"Picanha Bovina Resfriada",
		);
		expect(screen.getByText("PIC BOV RESF KG")).toBeInTheDocument();
		await pickStores("Loja(s)", ["TODAS AS LOJAS"]);
		await userEvent.type(screen.getByLabelText("Nome da oferta"), "Açougue");
		fireEvent.change(screen.getByLabelText("Início"), {
			target: { value: "2026-09-16" },
		});
		fireEvent.change(screen.getByLabelText("Fim"), {
			target: { value: "2026-09-16" },
		});
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar oferta/ }),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/promotions"),
		);
		expect(api.last("POST", /\/v1\/promotions$/)?.body).toMatchObject({
			storeIds: [STORE_A, STORE_B],
			source: "spreadsheet",
			items: [
				{ sku: "1001", priceCents: 7990, unit: "KG", category: "acougue" },
			],
		});
	});

	it("shows the normalization warning and lets choose another file", async () => {
		setup({
			items: [imported],
			provider: "local",
			model: null,
			warning: "IA não configurada; usado normalizador local.",
		});
		await userEvent.upload(
			await screen.findByLabelText("Selecionar planilha"),
			csv(),
		);
		expect(
			await screen.findByText(
				"Importado. IA não concluiu a normalização: IA não configurada; usado normalizador local.",
			),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: /Escolher outra planilha/ }),
		);
		expect(screen.getByLabelText("Selecionar planilha")).toBeInTheDocument();
	});

	it("shows the upload error", async () => {
		setup(() =>
			problem(400, "invalid_input", {
				fix: "Envie uma planilha .xlsx, .xls ou .csv.",
			}),
		);
		await userEvent.upload(
			await screen.findByLabelText("Selecionar planilha"),
			csv(),
		);
		expect(
			await screen.findByText("Erro: Envie uma planilha .xlsx, .xls ou .csv."),
		).toBeInTheDocument();
	});

	it("is forbidden without promotion:create", async () => {
		mockFetch({ "GET /v1/me": () => ok(PROMO_ME.none) });
		renderWithProviders(<ImportSpreadsheetPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});

describe("ImportReportPage", () => {
	beforeEach(() => toast.success.mockClear());

	const report = {
		promotions: [
			{
				name: "PADARIA 16/09",
				startsOn: "2026-09-16",
				endsOn: "2026-09-18",
				items: [imported, imported],
			},
			{
				name: "HORTIFRUTI",
				startsOn: "2026-09-17",
				endsOn: "2026-09-17",
				items: [imported],
			},
			{ name: "SEM DATA", startsOn: "", endsOn: "", items: [imported] },
		],
	};

	function setup(result: () => Response = () => ok(report)) {
		const api = mockFetch({
			"GET /v1/me": () => ok(PROMO_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"POST /v1/promotions/imports/erp-report": result,
			"POST /v1/promotions": () =>
				ok({ promotions: [promotion()], message: "ok" }),
		});
		renderWithProviders(<ImportReportPage />);
		return api;
	}

	const upload = async () => {
		await userEvent.upload(
			await screen.findByLabelText("Selecionar relatório PDF"),
			pdf(),
		);
		await screen.findByText("Promoções identificadas no relatório");
	};

	it("lists, removes and publishes the selected promotions", async () => {
		const api = setup();
		await upload();
		expect(
			screen.getByText(
				"3 promoção(ões) identificada(s) no relatório. Confira antes de publicar.",
			),
		).toBeInTheDocument();
		expect(screen.getByText("16/09/2026 até 18/09/2026")).toBeInTheDocument();
		expect(screen.getByText("2 produtos")).toBeInTheDocument();
		expect(screen.getByText("Vigência não identificada")).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("button", { name: /Publicar selecionadas/ }),
		);
		expect(
			screen.getByText(
				"Selecione pelo menos uma loja que receberá as ofertas.",
			),
		).toBeInTheDocument();

		await pickStores("Lojas de destino", ["Centro"]);
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar selecionadas/ }),
		);
		expect(
			screen.getByText('Revise "SEM DATA": confira nome, vigência e itens.'),
		).toBeInTheDocument();

		const items = screen.getAllByRole("listitem");
		await userEvent.click(
			within(items[2] as HTMLElement).getByRole("button", { name: /Remover/ }),
		);
		await userEvent.click(
			screen.getByRole("checkbox", { name: "Selecionar HORTIFRUTI" }),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar selecionadas/ }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"1 promoção(ões) publicada(s) em 1 loja(s) com sucesso.",
			),
		);
		expect(api.last("POST", /\/v1\/promotions$/)?.body).toMatchObject({
			storeIds: [STORE_A],
			name: "PADARIA 16/09",
			source: "erp_report",
		});
		expect(screen.queryByText("PADARIA 16/09")).toBeNull();
		expect(screen.getByText("HORTIFRUTI")).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("checkbox", { name: "Selecionar HORTIFRUTI" }),
		);
		await userEvent.click(
			screen.getByRole("checkbox", { name: "Selecionar HORTIFRUTI" }),
		);
		await userEvent.click(screen.getByRole("button", { name: /Remover/ }));
		expect(
			screen.getByText("Nenhuma promoção restante. Envie outro relatório."),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar selecionadas/ }),
		);
		expect(
			screen.getByText("Selecione pelo menos uma promoção."),
		).toBeInTheDocument();
	});

	it("reviews one promotion in the editor and publishes it", async () => {
		const api = setup();
		await upload();
		await pickStores("Lojas de destino", ["Bairro"]);
		const [first] = screen.getAllByRole("listitem");
		await userEvent.click(
			within(first as HTMLElement).getByRole("button", { name: "Revisar" }),
		);
		expect(
			await screen.findByText("Revisar promoção do relatório"),
		).toBeInTheDocument();
		expect(screen.getByLabelText("Nome da oferta")).toHaveValue(
			"PADARIA 16/09",
		);
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar oferta/ }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Promoção publicada com sucesso em 1 loja(s).",
			),
		);
		expect(api.last("POST", /\/v1\/promotions$/)?.body).toMatchObject({
			storeIds: [STORE_B],
			source: "erp_report",
		});
		expect(await screen.findByText("HORTIFRUTI")).toBeInTheDocument();
		expect(screen.queryByText("PADARIA 16/09")).toBeNull();
	});

	it("goes back from the review and can choose another report", async () => {
		setup();
		await upload();
		await userEvent.click(
			screen.getAllByRole("button", { name: "Revisar" })[0] as HTMLElement,
		);
		await userEvent.click(
			await screen.findByRole("button", {
				name: "Voltar às promoções identificadas",
			}),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /Escolher outro relatório/ }),
		);
		expect(
			screen.getByLabelText("Selecionar relatório PDF"),
		).toBeInTheDocument();
	});

	it("shows why the report failed", async () => {
		setup(() =>
			problem(422, "unprocessable", {
				fix: "Nenhuma promoção foi identificada no relatório.",
			}),
		);
		await userEvent.upload(
			await screen.findByLabelText("Selecionar relatório PDF"),
			pdf(),
		);
		expect(
			await screen.findByText(
				"Erro: Nenhuma promoção foi identificada no relatório.",
			),
		).toBeInTheDocument();
	});

	it("stops the batch when a publish fails", async () => {
		const api = setup();
		api.on("POST /v1/promotions", () =>
			problem(400, "invalid_input", { fix: "Loja não encontrada ou inativa." }),
		);
		await upload();
		await pickStores("Lojas de destino", ["Centro"]);
		await userEvent.click(
			screen.getByRole("checkbox", { name: "Selecionar SEM DATA" }),
		);
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar selecionadas/ }),
		);
		expect(
			await screen.findByText("Erro: Loja não encontrada ou inativa."),
		).toBeInTheDocument();
	});
});
