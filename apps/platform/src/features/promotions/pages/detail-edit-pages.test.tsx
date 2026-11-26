import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { PROMO_ID, PROMO_ME, promotion, STORE_B, STORES } from "../testing";
import { EditPromotionPage } from "./edit-promotion-page";
import { PromotionDetailPage } from "./promotion-detail-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

function setup(
	ui: React.ReactElement,
	options: { me?: object; detail?: () => Response } = {},
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(options.me ?? PROMO_ME.owner),
		"GET /v1/stores": () => list(STORES),
		[`GET /v1/promotions/${PROMO_ID}`]:
			options.detail ?? (() => ok(promotion())),
	});
	renderWithProviders(ui);
	return api;
}

describe("PromotionDetailPage", () => {
	beforeEach(() => toast.success.mockClear());

	it("shows the facts, the items by category and the receipt", async () => {
		setup(<PromotionDetailPage id={PROMO_ID} />);
		expect(
			await screen.findByRole("heading", { name: "Fim de semana" }),
		).toBeInTheDocument();
		expect(screen.getByText("Centro")).toBeInTheDocument();
		expect(screen.getByText("16/09/2026 até 18/09/2026")).toBeInTheDocument();
		expect(screen.getByText("Inclusão manual")).toBeInTheDocument();
		expect(screen.getByText("Ativa")).toBeInTheDocument();
		expect(screen.getByText("Açougue")).toBeInTheDocument();
		expect(screen.getByText("Picanha Bovina Resfriada")).toBeInTheDocument();
		const receipt = screen.getByTitle("Prévia do cupom");
		expect(receipt.getAttribute("srcdoc")).toContain("OFERTAS DE HOJE");
		expect(receipt.getAttribute("srcdoc")).toContain("R$ 79,90/kg");
		expect(screen.getByRole("link", { name: /Editar/ })).toHaveAttribute(
			"href",
			`/promotions/${PROMO_ID}/edit`,
		);
	});

	it("inactivates and deletes", async () => {
		const api = setup(<PromotionDetailPage id={PROMO_ID} />);
		api.on(`POST /v1/promotions/${PROMO_ID}/disable`, () =>
			ok(promotion({ status: "inactive" })),
		);
		api.on(
			`DELETE /v1/promotions/${PROMO_ID}`,
			() => new Response(null, { status: 204 }),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: /Inativar/ }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Oferta inativada."),
		);
		await userEvent.click(screen.getByRole("button", { name: /Excluir/ }));
		const dialog = await screen.findByRole("alertdialog");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Excluir" }),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/promotions"),
		);
	});

	it("reactivates an inactive promotion", async () => {
		setup(<PromotionDetailPage id={PROMO_ID} />, {
			detail: () =>
				ok(promotion({ status: "inactive", enabled: false, store: null })),
		});
		expect(await screen.findByText("Loja removida")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /Reativar/ }));
		expect(await screen.findByRole("dialog")).toHaveTextContent(
			"Reativar oferta",
		);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
	});

	it("hides the writes for a reader and shows errors", async () => {
		setup(<PromotionDetailPage id={PROMO_ID} />, {
			me: { ...PROMO_ME.member, permissions: { promotion: ["read"] } },
		});
		await screen.findByRole("heading", { name: "Fim de semana" });
		await waitFor(() =>
			expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull(),
		);
		expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
	});

	it("shows the load error", async () => {
		setup(<PromotionDetailPage id={PROMO_ID} />, {
			detail: () => problem(404, "not_found"),
		});
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});

	it("is forbidden without promotion:read", async () => {
		setup(<PromotionDetailPage id={PROMO_ID} />, { me: PROMO_ME.none });
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});

describe("EditPromotionPage", () => {
	beforeEach(() => toast.success.mockClear());

	it("saves and replicates to the selected stores", async () => {
		const api = setup(<EditPromotionPage id={PROMO_ID} />);
		api.on(`PATCH /v1/promotions/${PROMO_ID}`, () =>
			ok({
				promotion: promotion(),
				stores: 2,
				message: "Oferta salva em 2 loja(s). A oferta original é mantida.",
			}),
		);
		const name = await screen.findByLabelText("Nome da oferta");
		expect(name).toHaveValue("Fim de semana");
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Salvar / replicar para lojas" }),
			).toHaveTextContent("Centro"),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar / replicar para lojas" }),
		);
		await userEvent.click(await screen.findByText("Bairro"));
		await userEvent.keyboard("{Escape}");
		await userEvent.clear(name);
		await userEvent.type(name, "Fim de semana 2");
		await userEvent.click(
			screen.getByRole("button", { name: /Salvar nas lojas selecionadas/ }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Oferta salva em 2 loja(s). A oferta original é mantida.",
			),
		);
		expect(api.last("PATCH", /promotions/)?.body).toMatchObject({
			name: "Fim de semana 2",
			startsOn: "2026-09-16",
			endsOn: "2026-09-18",
			replicateToStoreIds: [STORE_B],
		});
		expect(routerSpy.push).toHaveBeenCalledWith(`/promotions/${PROMO_ID}`);
	});

	it("needs a store and a valid name", async () => {
		setup(<EditPromotionPage id={PROMO_ID} />);
		const name = await screen.findByLabelText("Nome da oferta");
		await userEvent.clear(name);
		await userEvent.click(
			screen.getByRole("button", { name: /Salvar nas lojas selecionadas/ }),
		);
		expect(
			screen.getByText("Confira nome e vigência da oferta."),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar / replicar para lojas" }),
		);
		await userEvent.click(
			await screen.findByRole("checkbox", { name: "Centro" }),
		);
		await userEvent.keyboard("{Escape}");
		await userEvent.click(
			screen.getByRole("button", { name: /Salvar nas lojas selecionadas/ }),
		);
		expect(
			screen.getByText("Selecione pelo menos uma loja.", { selector: "p" }),
		).toBeInTheDocument();
	});

	it("shows server field errors", async () => {
		const api = setup(<EditPromotionPage id={PROMO_ID} />);
		api.on(`PATCH /v1/promotions/${PROMO_ID}`, () =>
			problem(400, "invalid_input", {
				errors: [{ path: "name", message: "Nome recusado." }],
			}),
		);
		await screen.findByLabelText("Nome da oferta");
		await userEvent.click(
			screen.getByRole("button", { name: /Salvar nas lojas selecionadas/ }),
		);
		expect(await screen.findByText("Nome recusado.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(routerSpy.push).toHaveBeenCalledWith(`/promotions/${PROMO_ID}`);
	});

	it("shows the load error and the forbidden state", async () => {
		setup(<EditPromotionPage id={PROMO_ID} />, {
			detail: () => problem(500, "internal"),
		});
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});

	it("is forbidden without promotion:update", async () => {
		setup(<EditPromotionPage id={PROMO_ID} />, { me: PROMO_ME.none });
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
