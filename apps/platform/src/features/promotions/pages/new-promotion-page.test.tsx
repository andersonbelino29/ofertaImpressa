import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { PROMO_ME, promotion, STORE_A, STORES } from "../testing";
import { NewPromotionPage } from "./new-promotion-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

function setup(me: object = PROMO_ME.owner) {
	const api = mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"POST /v1/promotions": () =>
			ok({ promotions: [promotion()], message: "ok" }),
	});
	renderWithProviders(<NewPromotionPage />);
	return api;
}

const fillHeader = async () => {
	await userEvent.click(screen.getByRole("button", { name: "Loja(s)" }));
	await userEvent.click(await screen.findByText("Centro"));
	await userEvent.keyboard("{Escape}");
	await userEvent.type(
		screen.getByLabelText("Nome da oferta"),
		"Ofertas do dia",
	);
	fireEvent.change(screen.getByLabelText("Início"), {
		target: { value: "2026-09-16" },
	});
	fireEvent.change(screen.getByLabelText("Fim"), {
		target: { value: "2026-09-18" },
	});
};

describe("NewPromotionPage (editor, manual)", () => {
	beforeEach(() => toast.success.mockClear());

	it("asks for stores, name and dates before creating rows", async () => {
		setup();
		await userEvent.click(
			await screen.findByRole("button", { name: /Criar itens/ }),
		);
		expect(
			screen.getByText(
				"Selecione pelo menos uma loja e preencha nome, início e fim da promoção.",
			),
		).toBeInTheDocument();
		expect(screen.getByLabelText("Nome da oferta")).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(screen.getByRole("button", { name: "Loja(s)" })).toHaveAttribute(
			"aria-invalid",
			"true",
		);
	});

	it("shows the name error after leaving the field", async () => {
		setup();
		const name = await screen.findByLabelText("Nome da oferta");
		await userEvent.type(name, "ab");
		expect(
			screen.queryByText("Informe o nome da oferta (mínimo 3 caracteres)."),
		).toBeNull();
		await userEvent.tab();
		expect(
			screen.getByText("Informe o nome da oferta (mínimo 3 caracteres)."),
		).toBeInTheDocument();
	});

	it("limits the number of blank rows to 99", async () => {
		setup();
		await screen.findByLabelText("Nome da oferta");
		await fillHeader();
		fireEvent.change(screen.getByLabelText("Quantidade de itens (1 a 99)"), {
			target: { value: "150" },
		});
		await userEvent.click(screen.getByRole("button", { name: /Criar itens/ }));
		expect(
			await screen.findAllByRole("listitem", { name: /^Item \d+$/ }),
		).toHaveLength(99);
	});

	it("creates the rows, validates them and publishes", async () => {
		const api = setup();
		await screen.findByLabelText("Nome da oferta");
		await fillHeader();
		fireEvent.change(screen.getByLabelText("Quantidade de itens (1 a 99)"), {
			target: { value: "2" },
		});
		await userEvent.click(screen.getByRole("button", { name: /Criar itens/ }));
		expect(
			await screen.findAllByRole("listitem", { name: /^Item \d+$/ }),
		).toHaveLength(2);
		expect(screen.getAllByText("Item manual")).toHaveLength(2);

		await userEvent.click(
			screen.getByRole("button", { name: /Publicar oferta/ }),
		);
		expect(screen.getAllByText("Informe a descrição do produto.")).toHaveLength(
			2,
		);
		expect(
			screen.getAllByText("Informe um preço maior que zero."),
		).toHaveLength(2);
		expect(api.last("POST", /\/v1\/promotions$/)).toBeUndefined();

		const [first, second] = screen.getAllByRole("listitem", {
			name: /^Item \d+$/,
		});
		const row1 = within(first as HTMLElement);
		await userEvent.type(
			row1.getByLabelText("Descrição OfertaHub 1"),
			"Arroz Tio João 5kg",
		);
		await userEvent.type(row1.getByLabelText("Preço 1"), "2499");
		expect(row1.getByLabelText("Preço 1")).toHaveValue("24,99");
		await userEvent.selectOptions(
			row1.getByLabelText("Categoria 1"),
			"mercearia",
		);
		const unit = row1.getByLabelText("Un. 1");
		await userEvent.clear(unit);
		await userEvent.type(unit, "pct");
		expect(unit).toHaveValue("PCT");
		await userEvent.click(
			within(second as HTMLElement).getByRole("button", {
				name: /Excluir item/,
			}),
		);
		await userEvent.click(screen.getByRole("button", { name: /Inserir item/ }));
		const third = screen.getAllByRole("listitem", {
			name: /^Item \d+$/,
		})[1] as HTMLElement;
		await userEvent.type(
			within(third).getByLabelText("Descrição OfertaHub 2"),
			"Picanha",
		);
		await userEvent.type(within(third).getByLabelText("Preço 2"), "7990");
		await userEvent.selectOptions(
			within(third).getByLabelText("Categoria 2"),
			"acougue",
		);

		await userEvent.click(
			screen.getByRole("button", { name: /Publicar oferta/ }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Promoção publicada com sucesso em 1 loja(s).",
			),
		);
		expect(api.last("POST", /\/v1\/promotions$/)?.body).toEqual({
			storeIds: [STORE_A],
			name: "Ofertas do dia",
			startsOn: "2026-09-16",
			endsOn: "2026-09-18",
			source: "manual",
			items: [
				{
					sku: null,
					originalDescription: "Item manual",
					description: "Arroz Tio João 5kg",
					category: "mercearia",
					priceCents: 2499,
					unit: "PCT",
				},
				{
					sku: null,
					originalDescription: "Item manual",
					description: "Picanha",
					category: "acougue",
					priceCents: 7990,
					unit: "UN",
				},
			],
		});
		expect(routerSpy.push).toHaveBeenCalledWith("/promotions");
	}, 60_000);

	it("puts the server's field errors on the form", async () => {
		const api = setup();
		api.on("POST /v1/promotions", () =>
			problem(400, "invalid_input", {
				fix: "Loja não encontrada ou inativa.",
				errors: [{ path: "items.0.priceCents", message: "Preço recusado." }],
			}),
		);
		await screen.findByLabelText("Nome da oferta");
		await fillHeader();
		await userEvent.click(screen.getByRole("button", { name: /Criar itens/ }));
		const row = within(screen.getByRole("listitem", { name: "Item 1" }));
		await userEvent.type(row.getByLabelText("Descrição OfertaHub 1"), "Leite");
		await userEvent.type(row.getByLabelText("Preço 1"), "499");
		await userEvent.click(
			screen.getByRole("button", { name: /Publicar oferta/ }),
		);
		expect(await screen.findByText("Preço recusado.")).toBeInTheDocument();
		expect(toast.error).toHaveBeenCalled();
	});

	it("goes back on cancel", async () => {
		setup();
		await userEvent.click(
			await screen.findByRole("button", { name: "Cancelar" }),
		);
		expect(routerSpy.push).toHaveBeenCalledWith("/promotions");
	});

	it("is forbidden without promotion:create", async () => {
		setup(PROMO_ME.none);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
