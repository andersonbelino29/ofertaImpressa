import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { ME_ANALYTICS, overviewFixture, STORES } from "../testing";
import { DashboardScreen } from "./dashboard-screen";

const saveFile = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/save-file", () => ({ saveFile }));

const NOW = new Date("2026-11-10T15:00:00Z");

function setup(
	me: object = ME_ANALYTICS.manager,
	overview = () => ok(overviewFixture()),
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/analytics/dashboard": overview,
		"GET /v1/analytics/dashboard/export.csv": () => new Response("x"),
		"GET /v1/analytics/store-flows": () =>
			ok({ storeId: "s1", day: "2026-11-10", coupons: null, updatedAt: null }),
	});
	const onUrlUpdate = vi.fn();
	renderWithProviders(<DashboardScreen now={NOW} />, { onUrlUpdate });
	return { api, onUrlUpdate };
}

describe("DashboardScreen", () => {
	it("renders the KPIs, charts and insights of the period", async () => {
		const { api } = setup();
		expect(
			await screen.findByRole("article", { name: "Impressões do Totem" }),
		).toHaveTextContent("120");
		const impressions = screen.getByRole("article", {
			name: "Impressões do Totem",
		});
		expect(impressions).toHaveTextContent("8,5%");
		expect(impressions).toHaveTextContent("↑ 20,0%");
		expect(
			screen.getByRole("article", { name: "Novos Cadastros" }),
		).toHaveTextContent("↓ 25,0%");
		expect(
			screen.getByRole("article", { name: "Impressões sem cadastro" }),
		).toHaveTextContent("Novo movimento");
		expect(
			screen.getByRole("article", { name: "Ofertas Ativas" }),
		).toHaveTextContent("42 itens vigentes hoje");
		expect(
			screen.getByRole("article", { name: "Totens Ativos" }),
		).toHaveTextContent("2/3");
		expect(screen.getByText("1.420")).toBeInTheDocument();
		expect(
			screen.getByText(/10 de novembro de 2026 · Todas as lojas/),
		).toBeInTheDocument();
		expect(
			screen.getByText("Bairro está sem oferta vigente"),
		).toBeInTheDocument();
		expect(screen.getByText("Maior movimento às 10h")).toBeInTheDocument();
		expect(
			screen.getByText(/20 respostas “Já sou cadastrado”/),
		).toBeInTheDocument();
		expect(
			screen.getByRole("cell", { name: "Centro · Segunda: 10 impressões" }),
		).toBeInTheDocument();
		expect(screen.getByText("04/11 a 10/11 · Brasília")).toBeInTheDocument();
		expect(api.last("GET", /dashboard$/)?.url.searchParams.get("from")).toBe(
			"2026-11-04",
		);
	});

	it("filters by a store of the ranking and changes the period in the URL", async () => {
		const { onUrlUpdate } = setup();
		const ranking = await screen.findByRole("region", {
			name: "Desempenho por loja",
		});
		await userEvent.click(within(ranking).getByTitle("Filtrar Centro"));
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenLastCalledWith(
				expect.objectContaining({ queryString: "?store=s1" }),
			),
		);
	});

	it("switching to Personalizado keeps the current range in De/Até", async () => {
		const { onUrlUpdate } = setup();
		await screen.findByRole("article", { name: "Impressões do Totem" });
		await userEvent.click(screen.getByRole("combobox", { name: "Período" }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Personalizado" }),
		);
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenLastCalledWith(
				expect.objectContaining({
					queryString: "?period=custom&from=2026-11-04&to=2026-11-10",
				}),
			),
		);
		await userEvent.click(screen.getByRole("combobox", { name: "Período" }));
		await userEvent.click(await screen.findByRole("option", { name: "Hoje" }));
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenLastCalledWith(
				expect.objectContaining({ queryString: "?period=today" }),
			),
		);
	});

	it("keeps the last data on screen when a refresh fails", async () => {
		let calls = 0;
		setup(ME_ANALYTICS.manager, () => {
			calls += 1;
			return calls === 1
				? ok(overviewFixture())
				: problem(500, "internal", { title: "Falhou" });
		});
		await screen.findByRole("article", { name: "Impressões do Totem" });
		await userEvent.click(screen.getByRole("button", { name: "Atualizar" }));
		expect(
			await screen.findByText("Os indicadores não foram atualizados."),
		).toBeInTheDocument();
		expect(screen.getByText("Aguardando conexão")).toBeInTheDocument();
	});

	it("validates the custom range (366 days)", async () => {
		const api = mockFetch({
			"GET /v1/me": () => ok(ME_ANALYTICS.manager),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/dashboard": () => ok(overviewFixture()),
		});
		renderWithProviders(<DashboardScreen now={NOW} />, {
			searchParams: "?period=custom&from=2024-01-01&to=2026-01-01",
		});
		expect(
			await screen.findByText("Selecione um intervalo válido de até 366 dias."),
		).toBeInTheDocument();
		expect(api.last("GET", /dashboard$/)).toBeUndefined();
	});

	it("exports the CSV and opens the period details", async () => {
		setup();
		await screen.findByRole("article", { name: "Impressões do Totem" });
		await userEvent.click(screen.getByRole("button", { name: "Exportar" }));
		await waitFor(() =>
			expect(saveFile).toHaveBeenCalledWith(
				expect.any(Blob),
				"OfertaHub_2026-11-04_2026-11-10.csv",
			),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Ver detalhes →" }),
		);
		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByText("Resultados do período"),
		).toBeInTheDocument();
		expect(within(dialog).getByText("09/11/2026")).toBeInTheDocument();
		await userEvent.click(
			within(dialog).getByRole("tab", { name: "Por loja" }),
		);
		expect(
			within(dialog).getByRole("cell", { name: "Bairro" }),
		).toBeInTheDocument();
	});

	it("shows the empty cards when there is nothing yet", async () => {
		setup(ME_ANALYTICS.viewer, () =>
			ok(
				overviewFixture({
					ranking: [],
					insights: [],
					heatmap: { rows: [], max: 0 },
					daily: [{ day: "2026-11-10", impressions: 0, newContacts: 0 }],
				}),
			),
		);
		expect(await screen.findByText("Sua rede começa aqui")).toBeInTheDocument();
		expect(
			screen.getByText("Pronto para gerar resultados"),
		).toBeInTheDocument();
		expect(screen.getByText("Sem movimento no período")).toBeInTheDocument();
		expect(
			screen.getByText("Cadastre suas lojas para acompanhar o engajamento."),
		).toBeInTheDocument();
		// a viewer without storeFlow:update does not see the insert button
		expect(
			screen.queryByRole("button", { name: /Inserir fluxo da loja/ }),
		).not.toBeInTheDocument();
	});

	it("shows the error state with a retry", async () => {
		let calls = 0;
		setup(ME_ANALYTICS.manager, () => {
			calls += 1;
			return calls === 1 ? problem(500, "internal") : ok(overviewFixture());
		});
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Tentar novamente" }),
		);
		expect(
			await screen.findByRole("article", { name: "Impressões do Totem" }),
		).toBeInTheDocument();
	});

	it("is forbidden without report:read", async () => {
		setup(ME_ANALYTICS.none);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("opens the flow dialog and switches the filters after saving", async () => {
		const { api, onUrlUpdate } = setup();
		api.on("PUT /v1/analytics/store-flows", () =>
			ok({ storeId: "s1", day: "2026-11-10", coupons: 300, updatedAt: "x" }),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: /Inserir fluxo da loja/ }),
		);
		const dialog = await screen.findByRole("dialog");
		await userEvent.type(
			within(dialog).getByLabelText("Quantidade de clientes / cupons fiscais"),
			"300",
		);
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar fluxo" }),
		);
		await waitFor(() =>
			expect(api.last("PUT", /store-flows/)?.body).toEqual({
				storeId: "s1",
				day: "2026-11-10",
				coupons: 300,
			}),
		);
		await waitFor(() =>
			expect(onUrlUpdate).toHaveBeenLastCalledWith(
				expect.objectContaining({ queryString: "?store=s1&period=today" }),
			),
		);
	});
});
