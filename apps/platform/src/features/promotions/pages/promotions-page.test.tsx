import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { json, list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { listItem, PROMO_ID, PROMO_ME, promotion, STORES } from "../testing";
import { PromotionsPage } from "./promotions-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const summary = {
	pending: 0,
	active: 3,
	scheduled: 1,
	inactive: 2,
	activeItems: 25,
};

function setup(
	options: {
		me?: object;
		items?: unknown[];
		searchParams?: string;
		nextCursor?: string;
	} = {},
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(options.me ?? PROMO_ME.owner),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/promotions/summary": () => ok(summary),
		"GET /v1/promotions": () =>
			list(options.items ?? [listItem()], options.nextCursor ?? null),
	});
	const urls: string[] = [];
	renderWithProviders(<PromotionsPage />, {
		searchParams: options.searchParams,
		onUrlUpdate: (event) => urls.push(event.queryString),
	});
	return { api, urls };
}

const openMenu = async () => {
	await userEvent.click(
		await screen.findByRole("button", { name: "Mais ações" }),
	);
};

describe("PromotionsPage", () => {
	beforeEach(() => {
		toast.success.mockClear();
	});

	it("shows the header, the actions, the cards and the active tab", async () => {
		const { api } = setup();
		expect(
			screen.getByRole("heading", { name: "Promoções" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Importe, confira, publique e gerencie suas ofertas."),
		).toBeInTheDocument();
		expect(await screen.findByText("Fim de semana")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Importar planilha/ }),
		).toHaveAttribute("href", "/promotions/import");
		expect(
			screen.getByRole("link", { name: /Importar relatório ERP/ }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Incluir manualmente/ }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Baixar planilha modelo/ }),
		).toHaveAttribute(
			"href",
			"/modelos/OfertaHub_MODELO_Importacao_Promocoes.xlsx",
		);
		expect(await screen.findByText("25")).toBeInTheDocument();
		expect(screen.getByText("Loja: Centro")).toBeInTheDocument();
		expect(screen.getByText("16/09/2026 até 18/09/2026")).toBeInTheDocument();
		expect(
			screen.getByText(
				"Ofertas inativas permanecem salvas até você excluí-las.",
			),
		).toBeInTheDocument();
		const request = api.last("GET", /\/v1\/promotions$/);
		expect(request?.url.searchParams.get("tab")).toBe("active");
		expect(request?.url.searchParams.get("sort")).toBe("createdAt:desc");
	});

	it("keeps the tab in the URL", async () => {
		const { urls } = setup();
		await screen.findByText("Fim de semana");
		await userEvent.click(screen.getByRole("tab", { name: "PROGRAMADAS" }));
		await waitFor(() => expect(urls.at(-1)).toContain("tab=scheduled"));
	});

	it("lists pending offers and approves from the menu", async () => {
		const { api } = setup({
			searchParams: "?tab=pending",
			items: [
				listItem({
					status: "pending",
					approval: "pending",
					enabled: false,
					source: "erp_api",
					externalCode: "91",
					name: "Promo Sysmo",
				}),
			],
		});
		api.on(`POST /v1/promotions/${PROMO_ID}/approve`, () =>
			ok({
				promotions: [promotion({ status: "active", approval: "approved" })],
				message: "Promoção aprovada com sucesso em 1 loja(s).",
			}),
		);
		expect(await screen.findByText("Promo Sysmo")).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "PENDENTES" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		expect(
			api.last("GET", /\/v1\/promotions$/)?.url.searchParams.get("tab"),
		).toBe("pending");
		await openMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Aprovar" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Promoção aprovada com sucesso em 1 loja(s).",
			),
		);
		expect(api.last("POST", /approve$/)).toBeTruthy();
	});

	it("loads the tab from the URL", async () => {
		const { api } = setup({ searchParams: "?tab=inactive&search=pao" });
		await screen.findByText("Fim de semana");
		const request = api.last("GET", /\/v1\/promotions$/);
		expect(request?.url.searchParams.get("tab")).toBe("inactive");
		expect(request?.url.searchParams.get("search")).toBe("pao");
		expect(screen.getByRole("tab", { name: "INATIVAS" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
	});

	it("says when the tab is empty", async () => {
		setup({ items: [] });
		expect(
			await screen.findByText("Nenhuma promoção nesta aba."),
		).toBeInTheDocument();
	});

	it("offers to clear filters when filtered", async () => {
		const { urls } = setup({ items: [], searchParams: "?search=xyz" });
		expect(
			await screen.findByText("Nenhuma promoção encontrada com esses filtros."),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Limpar filtros" }),
		);
		await waitFor(() => expect(urls.at(-1)).not.toContain("search"));
	});

	it("debounces the search into the URL", async () => {
		const { urls } = setup();
		await screen.findByText("Fim de semana");
		await userEvent.type(screen.getByRole("searchbox"), "pão");
		await waitFor(() => expect(urls.at(-1)).toContain("search=p"));
	});

	it("shows a retryable error", async () => {
		mockFetch({
			"GET /v1/me": () => ok(PROMO_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/promotions/summary": () => ok(summary),
			"GET /v1/promotions": () => problem(500, "internal"),
		});
		renderWithProviders(<PromotionsPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});

	it("is forbidden without promotion:read", async () => {
		setup({ me: PROMO_ME.none });
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("hides delete and create for a member", async () => {
		setup({ me: PROMO_ME.member });
		await screen.findByText("Fim de semana");
		await waitFor(() =>
			expect(
				screen.getByRole("link", { name: /Incluir manualmente/ }),
			).toBeInTheDocument(),
		);
		await openMenu();
		expect(
			await screen.findByRole("menuitem", { name: "Inativar" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("menuitem", { name: "Excluir" })).toBeNull();
	});

	it("inactivates from the menu", async () => {
		const { api } = setup();
		api.on(`POST /v1/promotions/${PROMO_ID}/disable`, () =>
			ok(promotion({ enabled: false, status: "inactive" })),
		);
		await screen.findByText("Fim de semana");
		await openMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Inativar" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Oferta inativada."),
		);
	});

	it("deletes after confirming", async () => {
		const { api } = setup();
		api.on(
			`DELETE /v1/promotions/${PROMO_ID}`,
			() => new Response(null, { status: 204 }),
		);
		await screen.findByText("Fim de semana");
		await openMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Excluir" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		expect(
			within(dialog).getByText(
				'Excluir definitivamente a oferta "Fim de semana"?',
			),
		).toBeInTheDocument();
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Excluir" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Oferta excluída definitivamente.",
			),
		);
		expect(api.last("DELETE", /promotions/)).toBeTruthy();
	});

	it("reactivates an inactive promotion with a valid vigência", async () => {
		const { api } = setup({
			items: [listItem({ status: "inactive", enabled: false })],
		});
		api.on(`POST /v1/promotions/${PROMO_ID}/enable`, () => ok(promotion()));
		await screen.findByText("Fim de semana");
		await openMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Reativar" }),
		);
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByText("Reativar oferta")).toBeInTheDocument();
		expect(within(dialog).getByText("Fim de semana")).toBeInTheDocument();
		const start = within(dialog).getByLabelText("Início");
		const end = within(dialog).getByLabelText("Fim");
		await userEvent.clear(start);
		await userEvent.type(start, "2026-10-10");
		await userEvent.clear(end);
		await userEvent.type(end, "2026-10-01");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar e reativar" }),
		);
		expect(
			await within(dialog).findByText(
				"A data final não pode ser anterior à inicial.",
			),
		).toBeInTheDocument();
		await userEvent.clear(end);
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar e reativar" }),
		);
		expect(
			await within(dialog).findByText(
				"Informe a nova vigência para reativar a oferta.",
			),
		).toBeInTheDocument();
		await userEvent.type(end, "2026-10-12");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Salvar e reativar" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Oferta reativada."),
		);
		expect(api.last("POST", /enable$/)?.body).toEqual({
			startsOn: "2026-10-10",
			endsOn: "2026-10-12",
		});
	});

	it("pages with the cursor", async () => {
		const { urls } = setup({ nextCursor: "cursor-2" });
		await screen.findByText("Fim de semana");
		await userEvent.click(
			await screen.findByRole("button", { name: /Próxima/ }),
		);
		await waitFor(() => expect(urls.at(-1)).toContain("cursor=cursor-2"));
		await userEvent.click(screen.getByRole("button", { name: /Anterior/ }));
		await waitFor(() => expect(urls.at(-1)).not.toContain("cursor"));
	});

	it("changes the sort", async () => {
		const { urls } = setup();
		await screen.findByText("Fim de semana");
		await userEvent.selectOptions(
			screen.getByRole("combobox", { name: "Ordenar" }),
			"name:asc",
		);
		await waitFor(() => expect(urls.at(-1)).toContain("sort=name:asc"));
	});

	it("does not break on an unexpected list payload", async () => {
		mockFetch({
			"GET /v1/me": () => ok(PROMO_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/promotions/summary": () => json({ data: summary, meta: {} }),
			"GET /v1/promotions": () => list([]),
		});
		renderWithProviders(<PromotionsPage />);
		expect(
			await screen.findByText("Nenhuma promoção nesta aba."),
		).toBeInTheDocument();
	});
});
