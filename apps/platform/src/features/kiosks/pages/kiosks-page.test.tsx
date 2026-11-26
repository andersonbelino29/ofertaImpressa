import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { baseRoutes, kiosk } from "../testing";
import { KiosksPage } from "./kiosks-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const SUMMARY = { total: 3, active: 1, pendingActivation: 1, inactive: 1 };

function api(role: "owner" | "member" = "owner") {
	return mockFetch({
		...baseRoutes(role),
		"GET /v1/kiosks/summary": () => ok(SUMMARY),
		"GET /v1/kiosks": (request) =>
			request.url.searchParams.get("cursor")
				? list([kiosk({ id: "k-3", name: "Fundos", status: "inactive" })])
				: list(
						[
							kiosk({ status: "active", code: "A1B2C3D4E5" }),
							kiosk({ id: "k-2", name: "Caixa", storeId: "s-2" }),
						],
						"c-1",
					),
	});
}

describe("KiosksPage", () => {
	it("shows header, cards and the devices with their store", async () => {
		api();
		renderWithProviders(<KiosksPage />);
		expect(screen.getByRole("heading", { name: "Totens" })).toBeInTheDocument();
		expect(
			screen.getByText(
				"Sua operação, seus dispositivos e a experiência do cliente.",
			),
		).toBeInTheDocument();
		expect(await screen.findByText("1/3")).toBeInTheDocument();
		const entrada = await screen.findByRole("article", {
			name: "Totem Entrada",
		});
		expect(within(entrada).getByText("Habilitado")).toBeInTheDocument();
		expect(
			await within(entrada).findByText("Mercado Centro"),
		).toBeInTheDocument();
		const caixa = screen.getByRole("article", { name: "Caixa" });
		expect(within(caixa).getByText("Mercado Bairro")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Simular Totem/ })).toHaveAttribute(
			"href",
			"/kiosks/simulate",
		);
		expect(
			await screen.findByRole("link", { name: /Novo Totem/ }),
		).toHaveAttribute("href", "/kiosks/new");
	});

	it("loads more devices and filters by status in the URL", async () => {
		const mock = api();
		const user = userEvent.setup();
		const onUrlUpdate = vi.fn();
		renderWithProviders(<KiosksPage />, { onUrlUpdate });
		await user.click(
			await screen.findByRole("button", { name: "Carregar mais" }),
		);
		expect(
			await screen.findByRole("article", { name: "Fundos" }),
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("combobox", { name: "Todas as situações" }),
		);
		await user.click(await screen.findByRole("option", { name: "Inativo" }));
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/kiosks$/)?.url.searchParams.get("status"),
			).toBe("inactive"),
		);
		expect(onUrlUpdate).toHaveBeenCalled();
	});

	it("searches with debounce and shows the filtered empty state", async () => {
		const mock = api();
		mock.on("GET /v1/kiosks", (request) =>
			request.url.searchParams.get("search") ? list([]) : list([kiosk()]),
		);
		const user = userEvent.setup();
		renderWithProviders(<KiosksPage />);
		await screen.findByRole("article", { name: "Totem Entrada" });
		await user.type(screen.getByLabelText("Buscar Totem"), "zzz");
		expect(
			await screen.findByText("Nenhum Totem com esses filtros."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
		expect(
			await screen.findByRole("article", { name: "Totem Entrada" }),
		).toBeInTheDocument();
	});

	it("empty state with the main action; read-only for a member", async () => {
		const mock = api("member");
		mock.on("GET /v1/kiosks", () => list([]));
		renderWithProviders(<KiosksPage />);
		expect(
			await screen.findByText("Nenhum Totem cadastrado"),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: /Novo Totem/ }),
		).not.toBeInTheDocument();
	});

	it("shows the screen error", async () => {
		const mock = api();
		mock.on("GET /v1/kiosks", () => problem(403, "forbidden"));
		renderWithProviders(<KiosksPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
