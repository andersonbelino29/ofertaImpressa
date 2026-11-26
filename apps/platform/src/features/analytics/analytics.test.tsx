import { renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import {
	createTestQueryClient,
	Providers,
	renderWithProviders,
} from "@/testing/render";
import { useEngagementToday, useKiosksPerformance } from "./api/hooks";
import { KiosksPerformance } from "./components/kiosks-performance";
import { StoresPerformance } from "./components/stores-performance";
import {
	defaultPerformanceFilters,
	performanceQueryOf,
	storeLocation,
} from "./model/filters";
import { kiosksPerformanceFixture, storesPerformanceFixture } from "./testing";

const NOW = new Date("2026-11-10T15:00:00Z");
const STORES = [
	{ id: "s1", name: "Centro" },
	{ id: "s2", name: "Bairro" },
];

describe("performance filters", () => {
	it("default to the last 30 days and map to the API query", () => {
		const state = defaultPerformanceFilters("2026-11-10");
		expect(state).toEqual({
			store: "all",
			from: "2026-10-12",
			to: "2026-11-10",
			origin: "all",
		});
		expect(performanceQueryOf(state)).toEqual({
			from: "2026-10-12",
			to: "2026-11-10",
			storeId: undefined,
			origin: "all",
		});
		expect(performanceQueryOf({ ...state, store: "s1" })?.storeId).toBe("s1");
		expect(performanceQueryOf({ ...state, from: "2026-11-11" })).toBeNull();
		expect(storeLocation({ city: "Campinas", state: "SP" })).toBe(
			"Campinas · SP",
		);
		expect(storeLocation({ city: null, state: "SP" })).toBe("SP");
	});
});

describe("analytics hooks", () => {
	const wrapper = ({ children }: { children: ReactNode }) => (
		<Providers client={createTestQueryClient()}>{children}</Providers>
	);

	it("engagement today with and without a store", async () => {
		const api = mockFetch({
			"GET /v1/analytics/engagement-today": () =>
				ok({
					interactions: 10,
					yes: 4,
					registered: 2,
					conversionRate: 40,
					recurrenceRate: 20,
				}),
		});
		const { result } = renderHook(
			() => ({ all: useEngagementToday(), one: useEngagementToday("s1") }),
			{ wrapper },
		);
		await waitFor(() => expect(result.current.one.data?.yes).toBe(4));
		await waitFor(() => expect(result.current.all.isSuccess).toBe(true));
		const urls = api.requests.map((r) => r.url.search);
		expect(urls).toContain("?storeId=s1");
		expect(urls).toContain("");
	});

	it("kiosks performance is idle without a query", () => {
		mockFetch({});
		const { result } = renderHook(() => useKiosksPerformance(null), {
			wrapper,
		});
		expect(result.current.fetchStatus).toBe("idle");
	});
});

describe("StoresPerformance", () => {
	it("renders stats, table, bars and distribution; filters by origin", async () => {
		const api = mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/stores-performance": () =>
				ok(storesPerformanceFixture()),
		});
		renderWithProviders(<StoresPerformance now={NOW} />);
		expect(
			await screen.findByRole("article", { name: "Lojas na seleção" }),
		).toHaveTextContent("2");
		expect(
			screen.getByRole("article", { name: "Conversão" }),
		).toHaveTextContent("25,0%");
		expect(screen.getByText("2 unidades")).toBeInTheDocument();
		const table = screen.getByRole("table");
		expect(within(table).getByText("Campinas · SP")).toBeInTheDocument();
		expect(within(table).getByText("—")).toBeInTheDocument();
		expect(
			within(table).getAllByRole("link", { name: "Editar →" })[0],
		).toHaveAttribute("href", "/stores/s1/edit");
		expect(screen.getByRole("img", { name: "Centro" })).toBeInTheDocument();
		expect(screen.getByText("75,0%")).toBeInTheDocument();
		expect(
			screen.getByText("Datas e horários de Brasília"),
		).toBeInTheDocument();
		expect(
			api.last("GET", /stores-performance/)?.url.searchParams.get("from"),
		).toBe("2026-10-12");

		await userEvent.click(screen.getByRole("combobox", { name: "Origem" }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Totens físicos" }),
		);
		await waitFor(() =>
			expect(
				api.last("GET", /stores-performance/)?.url.searchParams.get("origin"),
			).toBe("station"),
		);
	});

	it("says when there is no active store and validates the range", async () => {
		mockFetch({
			"GET /v1/stores": () => list([]),
			"GET /v1/analytics/stores-performance": () =>
				ok(
					storesPerformanceFixture({
						stores: [],
						totals: {
							stores: 0,
							impressions: 0,
							newContacts: 0,
							conversionRate: null,
						},
					}),
				),
		});
		renderWithProviders(<StoresPerformance now={NOW} />);
		expect(
			await screen.findByText(
				"Nenhuma loja ativa. Cadastre sua primeira unidade para acompanhar o desempenho.",
			),
		).toBeInTheDocument();
		await userEvent.clear(screen.getByLabelText("De"));
		expect(
			await screen.findByText("Escolha um intervalo válido de até 366 dias."),
		).toBeInTheDocument();
	});

	it("shows the error state", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/stores-performance": () => problem(403, "forbidden"),
		});
		renderWithProviders(<StoresPerformance now={NOW} />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});

describe("KiosksPerformance", () => {
	it("renders stats, devices, bars, recent activity and attention", async () => {
		const api = mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/kiosks-performance": () =>
				ok(kiosksPerformanceFixture()),
		});
		renderWithProviders(<KiosksPerformance now={NOW} />);
		expect(
			await screen.findByRole("article", { name: "Totens habilitados" }),
		).toHaveTextContent("2/3");
		expect(screen.getByText("3 dispositivos")).toBeInTheDocument();
		expect(screen.getByText("Habilitado")).toBeInTheDocument();
		expect(screen.getByText("Aguardando habilitação")).toBeInTheDocument();
		expect(screen.getByText("Inativo")).toBeInTheDocument();
		expect(
			screen.getByText("Última comunicação: 10/11/2026, 09:00"),
		).toBeInTheDocument();
		expect(
			screen.getAllByText("Última comunicação: Sem registro"),
		).toHaveLength(2);
		expect(
			screen.getByText("40 impressões · 8 novos cadastros"),
		).toBeInTheDocument();
		expect(
			screen.getByText(/5 impressões sem dispositivo identificado/),
		).toBeInTheDocument();
		expect(screen.getByText("Solicitação de impressão")).toBeInTheDocument();
		expect(screen.getByText("Impressão na simulação")).toBeInTheDocument();
		expect(screen.getByText("1 Totem inativo.")).toBeInTheDocument();

		await userEvent.click(screen.getByRole("combobox", { name: "Loja" }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Bairro" }),
		);
		await waitFor(() =>
			expect(
				api.last("GET", /kiosks-performance/)?.url.searchParams.get("storeId"),
			).toBe("s2"),
		);
	});

	it("empty states", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/kiosks-performance": () =>
				ok(
					kiosksPerformanceFixture({
						kiosks: [],
						recent: [],
						unattributedImpressions: 0,
						totals: {
							kiosks: 0,
							active: 0,
							inactive: 0,
							impressions: 0,
							newContacts: 0,
							conversionRate: null,
						},
					}),
				),
		});
		renderWithProviders(<KiosksPerformance now={NOW} />);
		expect(
			await screen.findByText(
				"Nenhum Totem cadastrado. Use Novo Totem / gerenciar para começar.",
			),
		).toBeInTheDocument();
		expect(screen.getAllByText("Sem registros para este filtro.")).toHaveLength(
			2,
		);
		expect(screen.getByText("Sem atividades no período.")).toBeInTheDocument();
		expect(screen.getByText("0 Totens inativos.")).toBeInTheDocument();
	});

	it("shows the error state with retry", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/kiosks-performance": () => problem(500, "internal"),
		});
		renderWithProviders(<KiosksPerformance now={NOW} />);
		expect(
			await screen.findByRole("button", { name: "Tentar novamente" }),
		).toBeInTheDocument();
	});
});
