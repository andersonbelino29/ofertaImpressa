import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { STORE_ME, storeFixture } from "../../testing";
import { StoresPage } from "./stores-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));
vi.mock("@/lib/api/save-file", () => ({ saveFile: vi.fn() }));

const CENTRO = storeFixture();
const BAIRRO = storeFixture({
	id: "s-2",
	name: "Mercado Bairro",
	status: "inactive",
	logoUrl: "https://cdn/bairro.png",
	street: null,
	number: null,
	neighborhood: null,
	city: null,
	state: null,
});

function api(me: object = STORE_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": (req) =>
			req.url.searchParams.get("cursor")
				? list([BAIRRO])
				: list([CENTRO, BAIRRO], "next-1"),
		"GET /v1/stores/summary": () => ok({ active: 1, inactive: 1, total: 2 }),
		"GET /v1/companies/summary": () => ok({ active: 1, inactive: 0, total: 1 }),
		"GET /v1/stores/export.csv": () => new Response("a;b\n"),
		"POST /v1/stores/s-1/status": () => ok({ ...CENTRO, status: "inactive" }),
		"DELETE /v1/stores/s-1": () =>
			problem(409, "conflict", {
				fix: "Inative a loja: ela mantém o histórico.",
			}),
		"DELETE /v1/stores/s-2": () => new Response(null, { status: 204 }),
	});
}

async function row(name: string) {
	return (await screen.findByText(name)).closest("tr") as HTMLElement;
}

describe("StoresPage", () => {
	it("shows the header, the cards and the rows", async () => {
		api();
		renderWithProviders(<StoresPage />);
		expect(screen.getByRole("heading", { name: "Lojas" })).toBeInTheDocument();
		expect(
			screen.getByText("Compare resultados e acompanhe cada unidade."),
		).toBeInTheDocument();
		const centro = await row("Mercado Centro");
		expect(
			within(centro).getByText("Rua Felipe Schmidt, 100 · Centro"),
		).toBeInTheDocument();
		expect(within(centro).getByText("Florianópolis / SC")).toBeInTheDocument();
		expect(within(centro).getByText("Mercado Bom Preço")).toBeInTheDocument();
		expect(within(centro).getByText("Ativa")).toBeInTheDocument();
		expect(within(centro).getByText("MC")).toBeInTheDocument();
		const bairro = await row("Mercado Bairro");
		expect(within(bairro).getByText("Inativa")).toBeInTheDocument();
		expect(
			within(bairro).getByText("Endereço não informado"),
		).toBeInTheDocument();
		expect(screen.getByText("Lojas ativas")).toBeInTheDocument();
		expect(await screen.findByText("1 ativas")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Nova loja/ })).toHaveAttribute(
			"href",
			"/stores/new",
		);
	});

	it("searches, filters by status and paginates through the API", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />, { searchParams: "?status=inactive" });
		await row("Mercado Centro");
		expect(
			mock.last("GET", /\/v1\/stores$/)?.url.searchParams.get("status"),
		).toBe("inactive");
		await user.type(screen.getByPlaceholderText(/Buscar por nome/), "bairro");
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/stores$/)?.url.searchParams.get("search"),
			).toBe("bairro"),
		);
		await user.click(screen.getByRole("button", { name: /Próxima página/ }));
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/stores$/)?.url.searchParams.get("cursor"),
			).toBe("next-1"),
		);
	});

	it("exports the CSV with the filters", async () => {
		const mock = api();
		const { saveFile } = await import("@/lib/api/save-file");
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />, { searchParams: "?search=centro" });
		await row("Mercado Centro");
		await user.click(screen.getByRole("button", { name: /Exportar CSV/ }));
		await waitFor(() => expect(saveFile).toHaveBeenCalled());
		expect(
			mock.last("GET", /export\.csv$/)?.url.searchParams.get("search"),
		).toBe("centro");
		expect(toast.success).toHaveBeenCalledWith("Exportação concluída.");
	});

	it("inactivates from the row actions", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />);
		const centro = await row("Mercado Centro");
		await user.click(
			within(centro).getByRole("button", {
				name: "Mais ações de Mercado Centro",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Inativar" }));
		await waitFor(() =>
			expect(mock.last("POST", /status$/)?.body).toEqual({
				status: "inactive",
			}),
		);
		expect(toast.success).toHaveBeenCalledWith(
			"Mercado Centro agora está inativa.",
		);
	});

	it("shows the fix when the delete conflicts", async () => {
		api();
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />);
		const centro = await row("Mercado Centro");
		await user.click(
			within(centro).getByRole("button", {
				name: "Mais ações de Mercado Centro",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		expect(
			await screen.findByText(
				"Excluir Mercado Centro? Esta ação não pode ser desfeita.",
			),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Sim, excluir" }));
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Não foi possível excluir Mercado Centro.",
				{ description: "Inative a loja: ela mantém o histórico." },
			),
		);
	});

	it("deletes a store without history", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />);
		const bairro = await row("Mercado Bairro");
		await user.click(
			within(bairro).getByRole("button", {
				name: "Mais ações de Mercado Bairro",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Ativar" }));
		await user.click(
			within(bairro).getByRole("button", {
				name: "Mais ações de Mercado Bairro",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		await user.click(
			await screen.findByRole("button", { name: "Sim, excluir" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Mercado Bairro excluída."),
		);
		expect(mock.last("DELETE", /s-2$/)).toBeTruthy();
	});

	it("hides writes from a member and shows the empty state", async () => {
		const mock = api(STORE_ME.member);
		mock.on("GET /v1/stores", () => list([]));
		renderWithProviders(<StoresPage />);
		expect(
			await screen.findByText("Nenhuma loja cadastrada"),
		).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: /Nova loja/ })).toBeNull();
	});

	it("offers to clear filters when nothing matches", async () => {
		const mock = api();
		mock.on("GET /v1/stores", () => list([]));
		const user = userEvent.setup();
		renderWithProviders(<StoresPage />, { searchParams: "?search=zzz" });
		await user.click(
			await screen.findByRole("button", { name: "Limpar filtros" }),
		);
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/stores$/)?.url.searchParams.get("search"),
			).toBeNull(),
		);
	});

	it("shows forbidden and error states", async () => {
		api(STORE_ME.none);
		renderWithProviders(<StoresPage />);
		expect(await screen.findByText(/permissão/i)).toBeInTheDocument();
	});

	it("shows the error state with retry", async () => {
		const mock = api();
		mock.on("GET /v1/stores", () => problem(500, "internal"));
		renderWithProviders(<StoresPage />);
		expect(
			await screen.findByRole("button", { name: /Tentar novamente/ }),
		).toBeInTheDocument();
	});
});
