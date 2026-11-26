import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { STORE_ME, storeFixture } from "../../testing";
import { StoreDetailPage } from "./store-detail-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

function api(me: object = STORE_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores/s-1": () => ok(storeFixture()),
		"POST /v1/stores/s-1/status": () =>
			ok(storeFixture({ status: "inactive" })),
		"DELETE /v1/stores/s-1": () => new Response(null, { status: 204 }),
	});
}

describe("StoreDetailPage", () => {
	it("shows the store read-only with hours and brand", async () => {
		api();
		renderWithProviders(<StoreDetailPage storeId="s-1" />);
		expect(
			await screen.findByRole("heading", { name: "Mercado Centro" }),
		).toBeInTheDocument();
		expect(screen.getByText("11.222.333/0001-81")).toBeInTheDocument();
		expect(screen.getByText("(48) 3333-4444")).toBeInTheDocument();
		expect(screen.getByText("(48) 99999-1234")).toBeInTheDocument();
		expect(screen.getByText("88010-000")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Mercado Bom Preço" }),
		).toHaveAttribute("href", "/companies/c-1");
		const hours = screen.getByRole("table");
		expect(within(hours).getByText("08:00 às 20:00")).toBeInTheDocument();
		expect(within(hours).getAllByText("Fechado")).toHaveLength(6);
		expect(screen.getAllByText("#078738").length).toBeGreaterThan(0);
		expect(screen.getByText("Padrão OfertaHub")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Editar/ })).toHaveAttribute(
			"href",
			"/stores/s-1/edit",
		);
	});

	it("inactivates and deletes from the header", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoreDetailPage storeId="s-1" />);
		await user.click(await screen.findByRole("button", { name: /Inativar/ }));
		await waitFor(() =>
			expect(mock.last("POST", /status$/)?.body).toEqual({
				status: "inactive",
			}),
		);
		await user.click(screen.getByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() => expect(routerSpy.push).toHaveBeenCalledWith("/stores"));
		expect(toast.success).toHaveBeenCalledWith("Mercado Centro excluída.");
	});

	it("reports status errors and generic delete errors", async () => {
		const mock = api();
		mock.on("GET /v1/stores/s-1", () =>
			ok(
				storeFixture({
					status: "inactive",
					logoUrl: "https://cdn/l.png",
					street: null,
					number: null,
					neighborhood: null,
					complement: null,
					city: null,
					state: null,
					legalName: null,
				}),
			),
		);
		mock.on("POST /v1/stores/s-1/status", () => problem(500, "internal"));
		mock.on("DELETE /v1/stores/s-1", () => problem(500, "internal"));
		const user = userEvent.setup();
		renderWithProviders(<StoreDetailPage storeId="s-1" />);
		expect(
			await screen.findByText("Endereço não informado"),
		).toBeInTheDocument();
		expect(screen.getByText("Logo da loja")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /Ativar/ }));
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
		await user.click(screen.getByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
		expect(routerSpy.push).not.toHaveBeenCalled();
	});

	it("shows read-only actions to a member and errors", async () => {
		const mock = api(STORE_ME.member);
		renderWithProviders(<StoreDetailPage storeId="s-1" />);
		expect(
			await screen.findByRole("heading", { name: "Mercado Centro" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Editar/ })).toBeNull();
		expect(screen.queryByRole("button", { name: /Excluir/ })).toBeNull();
		mock.on("GET /v1/stores/s-2", () => problem(404, "not_found"));
		renderWithProviders(<StoreDetailPage storeId="s-2" />);
		expect(
			await screen.findByRole("button", { name: /Tentar novamente/ }),
		).toBeInTheDocument();
	});

	it("is forbidden without store:read", async () => {
		api(STORE_ME.none);
		renderWithProviders(<StoreDetailPage storeId="s-1" />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});
});
