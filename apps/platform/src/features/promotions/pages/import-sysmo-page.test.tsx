import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { PROMO_ME, promotion, STORE_A, STORE_B, STORES } from "../testing";
import { ImportSysmoPage } from "./import-sysmo-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const item = {
	sku: "4712",
	originalDescription: "TOMATE KG",
	description: "Tomate Kg",
	category: "hortifruti",
	priceCents: 599,
	unit: "KG",
};

const ndjson = (...events: unknown[]) =>
	new Response(events.map((event) => JSON.stringify(event)).join("\n"), {
		headers: { "content-type": "application/x-ndjson" },
	});

const sysmoOk = (data: unknown) =>
	ndjson(
		{ type: "progress", progress: { step: "listing", page: 1 } },
		{ type: "done", data },
	);

const RESULT = {
	promotions: [
		{
			externalCode: "1279",
			name: "FEIRINHA ECONOMIA",
			startsOn: "2026-09-16",
			endsOn: "2026-09-18",
			storeIds: [STORE_A, STORE_B],
			items: [item],
		},
		{
			externalCode: "2063",
			name: "OFERTA NOVEMBRO",
			startsOn: "2026-09-16",
			endsOn: "2026-09-30",
			storeIds: [STORE_B],
			items: [item, { ...item, sku: "1" }],
		},
	],
	warning: "1 produto(s) sem descrição no Sysmo.",
	products: { total: 2, cached: 0, read: 1, missing: 1 },
};

function setup(
	result: () => Response = () => sysmoOk(RESULT),
	me: object = PROMO_ME.owner,
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"POST /v1/promotions/imports/sysmo/progress": result,
		"POST /v1/promotions": () =>
			ok({ promotions: [promotion()], message: "ok" }),
	});
	renderWithProviders(<ImportSysmoPage />);
	return api;
}

describe("ImportSysmoPage", () => {
	beforeEach(() => toast.success.mockClear());

	it("fetches the period, shows stores and the warning, and publishes in bulk as erp_api", async () => {
		const api = setup();
		const from = await screen.findByLabelText("Data inicial");
		await userEvent.clear(from);
		await userEvent.type(from, "2026-09-16");
		const to = screen.getByLabelText("Data final");
		await userEvent.clear(to);
		await userEvent.type(to, "2026-09-20");
		await userEvent.click(
			screen.getByRole("button", { name: "Buscar promoções" }),
		);

		expect(
			await screen.findByText(
				"2 promoções encontradas no Sysmo. Confira antes de publicar.",
			),
		).toBeInTheDocument();
		expect(api.last("POST", /progress$/)?.body).toEqual({
			from: "2026-09-16",
			to: "2026-09-20",
		});
		expect(screen.getByText(RESULT.warning)).toBeInTheDocument();
		expect(screen.getByText("Sysmo #1279")).toBeInTheDocument();
		expect(screen.getByText("2 lojas: Centro, Bairro")).toBeInTheDocument();

		await userEvent.click(
			screen.getByRole("checkbox", { name: "Selecionar OFERTA NOVEMBRO" }),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Publicar selecionadas" }),
		);
		expect(
			await screen.findByText("1 promoção(ões) publicada(s) com sucesso."),
		).toBeInTheDocument();
		const published = api.requests.filter(
			(r) => r.method === "POST" && r.url.pathname === "/v1/promotions",
		);
		expect(published.map((r) => r.body)).toEqual([
			expect.objectContaining({
				name: "FEIRINHA ECONOMIA",
				source: "erp_api",
				storeIds: [STORE_A, STORE_B],
			}),
		]);
		expect(toast.success).toHaveBeenCalled();
		expect(screen.getByText("OFERTA NOVEMBRO")).toBeInTheDocument();
		expect(screen.queryByText("FEIRINHA ECONOMIA")).not.toBeInTheDocument();
	});

	it("reviews one promotion in the editor and removes another", async () => {
		setup();
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		const row = (await screen.findByText("OFERTA NOVEMBRO")).closest(
			"li",
		) as HTMLElement;
		await userEvent.click(within(row).getByRole("button", { name: "Remover" }));
		expect(screen.queryByText("OFERTA NOVEMBRO")).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Revisar" }));
		expect(screen.getByLabelText("Nome da oferta")).toHaveValue(
			"FEIRINHA ECONOMIA",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Voltar às promoções do Sysmo" }),
		);
		expect(screen.getByText("FEIRINHA ECONOMIA")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Nova busca" }));
		expect(
			screen.getByRole("button", { name: "Buscar promoções" }),
		).toBeInTheDocument();
	});

	it("asks to select a promotion before publishing", async () => {
		setup(() =>
			sysmoOk({
				...RESULT,
				warning: null,
				promotions: RESULT.promotions.slice(0, 1),
			}),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		await userEvent.click(
			await screen.findByRole("checkbox", {
				name: "Selecionar FEIRINHA ECONOMIA",
			}),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Publicar selecionadas" }),
		);
		expect(
			screen.getByText("Selecione pelo menos uma promoção."),
		).toBeInTheDocument();
	});

	it("blocks an invalid promotion before publishing", async () => {
		setup(() =>
			sysmoOk({
				...RESULT,
				promotions: [{ ...RESULT.promotions[0], name: "AB" }],
			}),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		await screen.findByText("AB");
		await userEvent.click(
			screen.getByRole("button", { name: "Publicar selecionadas" }),
		);
		expect(
			screen.getByText('Revise "AB": confira nome, vigência e itens.'),
		).toBeInTheDocument();
	});

	it("shows the publish failure", async () => {
		const api = mockFetch({
			"GET /v1/me": () => ok(PROMO_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"POST /v1/promotions/imports/sysmo/progress": () => sysmoOk(RESULT),
			"POST /v1/promotions": () =>
				problem(400, "invalid_input", { fix: "Confira os itens." }),
		});
		renderWithProviders(<ImportSysmoPage />);
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Publicar selecionadas" }),
		);
		expect(
			await screen.findByText("Erro: Confira os itens."),
		).toBeInTheDocument();
		expect(api.requests.length).toBeGreaterThan(0);
	});

	it("links to the settings when the integration is not configured", async () => {
		setup(() =>
			problem(409, "erp_not_configured", {
				fix: "Configure a integração com o Sysmo em Configurações › Integrações.",
			}),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		expect(
			await screen.findByText("Integração com o Sysmo não configurada"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Configurar integração/ }),
		).toHaveAttribute("href", "/settings?tab=integrations");
	});

	it("shows an ERP failure without the setup hint", async () => {
		setup(() => problem(502, "erp_unavailable", { fix: "Sysmo fora do ar." }));
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		expect(
			await screen.findByText("Erro: Sysmo fora do ar."),
		).toBeInTheDocument();
		expect(
			screen.queryByText("Integração com o Sysmo não configurada"),
		).not.toBeInTheDocument();
	});

	it("shows each Sysmo step while the search is running", async () => {
		let push: ((chunk: string) => void) | undefined;
		let finish: (() => void) | undefined;
		const body = new ReadableStream({
			start(controller) {
				const encoder = new TextEncoder();
				push = (chunk) => controller.enqueue(encoder.encode(chunk));
				finish = () => controller.close();
			},
		});
		setup(() => new Response(body));
		await userEvent.click(
			await screen.findByRole("button", { name: "Buscar promoções" }),
		);
		push?.(
			`${JSON.stringify({ type: "progress", progress: { step: "listing", page: 1 } })}\n`,
		);
		expect(
			await screen.findByText("Buscando promoções no Sysmo, página 1."),
		).toBeInTheDocument();
		push?.(
			`${JSON.stringify({ type: "progress", progress: { step: "product", index: 1, total: 2, code: "3908", state: "reading" } })}\n`,
		);
		expect(
			await screen.findByText("Consultando produto 3908 (1 de 2)."),
		).toBeInTheDocument();
		push?.(
			`${JSON.stringify({
				type: "done",
				data: {
					promotions: [],
					warning: null,
					products: { total: 0, cached: 0, read: 0, missing: 0 },
				},
			})}\n`,
		);
		finish?.();
		expect(
			await screen.findByText(
				"Nenhuma promoção encontrada no Sysmo para o período.",
			),
		).toBeInTheDocument();
	});

	it("is forbidden without promotion:create", async () => {
		setup(undefined, PROMO_ME.none);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});
});
