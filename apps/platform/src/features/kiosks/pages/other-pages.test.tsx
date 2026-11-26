import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { baseRoutes, kiosk, layoutView } from "../testing";
import { KioskDetailPage } from "./kiosk-detail-page";
import { KioskFormPage } from "./kiosk-form-page";
import { KioskLayoutPage, StoreLayoutPage } from "./layout-pages";
import { previewSrc, SimulatePage } from "./simulate-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

describe("KioskDetailPage", () => {
	it("shows device and license and runs the header actions", async () => {
		const active = kiosk({
			status: "active",
			code: "A1B2C3D4E5",
			licensePlan: "annual",
			paymentMethod: "debit_card",
			activatedAt: "2026-11-10T15:00:00.000Z",
		});
		const mock = mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks/k-1": () => ok(active),
			"GET /v1/kiosks/k-1/installation": () => ok(null),
			"POST /v1/kiosks/k-1/status": () => ok({ ...active, status: "inactive" }),
		});
		const user = userEvent.setup();
		renderWithProviders(<KioskDetailPage kioskId="k-1" />);
		expect(
			await screen.findByRole("heading", { name: "Totem Entrada" }),
		).toBeInTheDocument();
		expect(screen.getByText("Plano Anual")).toBeInTheDocument();
		expect(screen.getByText("Cartão de débito")).toBeInTheDocument();
		expect(screen.getByText("A1B2C3D4E5")).toBeInTheDocument();
		expect(screen.getByText('15,6"')).toBeInTheDocument();
		await user.click(await screen.findByRole("button", { name: "Inativar" }));
		await user.click(await screen.findByRole("button", { name: "Inativar" }));
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Totem inativado."),
		);
		expect(mock.last("POST", /status$/)?.body).toEqual({ status: "inactive" });
	});

	it("deletes a pending kiosk and goes back to the list", async () => {
		mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks/k-1": () => ok(kiosk()),
			"GET /v1/kiosks/k-1/installation": () => ok(null),
			"DELETE /v1/kiosks/k-1": () => new Response(null, { status: 204 }),
		});
		const user = userEvent.setup();
		renderWithProviders(<KioskDetailPage kioskId="k-1" />);
		expect(
			await screen.findByText(
				"Sem licença. Use Ativar Totem para habilitar o dispositivo.",
			),
		).toBeInTheDocument();
		await user.click(await screen.findByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "SIM, EXCLUIR" }),
		);
		await waitFor(() => expect(routerSpy.push).toHaveBeenCalledWith("/kiosks"));
	});

	it("shows 404 as a screen error", async () => {
		mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks/k-1": () => problem(404, "not_found"),
		});
		renderWithProviders(<KioskDetailPage kioskId="k-1" />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});
});

describe("KioskFormPage", () => {
	it("new: the form with the only store preselected; forbidden for a member", async () => {
		mockFetch({
			...baseRoutes(),
			"GET /v1/stores": () => list([{ id: "s-1", name: "Única" }]),
		});
		const view = renderWithProviders(<KioskFormPage />);
		expect(
			await screen.findByRole("heading", { name: "Novo Totem" }),
		).toBeInTheDocument();
		expect(await screen.findByLabelText("Nome do Totem")).toBeInTheDocument();
		expect((await screen.findAllByText("Única")).length).toBeGreaterThan(0);
		view.unmount();

		mockFetch(baseRoutes("member"));
		renderWithProviders(<KioskFormPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("edit: loads the kiosk; error when it fails", async () => {
		const mock = mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks/k-1": () => ok(kiosk({ name: "Caixa" })),
		});
		const view = renderWithProviders(<KioskFormPage kioskId="k-1" />);
		expect(await screen.findByDisplayValue("Caixa")).toBeInTheDocument();
		view.unmount();
		mock.on("GET /v1/kiosks/k-2", () => problem(500, "internal"));
		renderWithProviders(<KioskFormPage kioskId="k-2" />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});
});

describe("layout pages", () => {
	it("store default: first store selected, switching store edits its layout", async () => {
		const mock = mockFetch({
			...baseRoutes(),
			"GET /v1/kiosk-layouts": () => ok(layoutView()),
		});
		const user = userEvent.setup();
		renderWithProviders(<StoreLayoutPage />);
		expect(
			await screen.findByRole("heading", { name: "Padrão visual da loja" }),
		).toBeInTheDocument();
		expect(
			await screen.findByLabelText("Título principal"),
		).toBeInTheDocument();
		expect(
			mock.last("GET", /kiosk-layouts/)?.url.searchParams.get("storeId"),
		).toBe("s-1");
		await user.click(screen.getByRole("combobox", { name: "Loja" }));
		await user.click(
			await screen.findByRole("option", { name: "Mercado Bairro" }),
		);
		await waitFor(() =>
			expect(
				mock.last("GET", /kiosk-layouts/)?.url.searchParams.get("storeId"),
			).toBe("s-2"),
		);
	});

	it("store default without stores; kiosk layout; forbidden for a member", async () => {
		mockFetch({ ...baseRoutes(), "GET /v1/stores": () => list([]) });
		const first = renderWithProviders(<StoreLayoutPage />);
		expect(
			await screen.findByText(
				"Cadastre uma loja para configurar o layout do Totem.",
			),
		).toBeInTheDocument();
		first.unmount();

		const mock = mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks/k-1": () => ok(kiosk()),
			"GET /v1/kiosk-layouts": () => ok(layoutView({ source: "store" })),
		});
		const second = renderWithProviders(<KioskLayoutPage kioskId="k-1" />);
		expect(
			await screen.findByText("Usando o padrão da loja"),
		).toBeInTheDocument();
		expect(
			mock.last("GET", /kiosk-layouts/)?.url.searchParams.get("kioskId"),
		).toBe("k-1");
		second.unmount();

		mockFetch(baseRoutes("member"));
		renderWithProviders(<KioskLayoutPage kioskId="k-1" />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});

describe("SimulatePage", () => {
	it("frames the runtime of the chosen store and kiosk", async () => {
		mockFetch({
			...baseRoutes(),
			"GET /v1/kiosks": () => list([kiosk({ name: "Totem Caixa" })]),
		});
		const user = userEvent.setup();
		renderWithProviders(<SimulatePage />);
		const frame = await screen.findByTitle("Simulação vertical do Totem");
		expect(frame).toHaveAttribute("src", "/kiosk/preview?store=s-1");
		await user.click(
			screen.getByRole("combobox", { name: "Totem da simulação" }),
		);
		await user.click(
			await screen.findByRole("option", { name: "Totem Caixa" }),
		);
		await waitFor(() =>
			expect(screen.getByTitle("Simulação vertical do Totem")).toHaveAttribute(
				"src",
				"/kiosk/preview?store=s-1&kiosk=k-1",
			),
		);
		await user.click(
			screen.getByRole("button", { name: /Reiniciar simulação/ }),
		);
		expect(
			screen.getByRole("link", { name: /Configurar layout/ }),
		).toHaveAttribute("href", "/kiosks/k-1/layout");
	});

	it("asks for a store when there is none", async () => {
		mockFetch({ ...baseRoutes(), "GET /v1/stores": () => list([]) });
		renderWithProviders(<SimulatePage />);
		expect(
			await screen.findByText("Cadastre uma loja para usar a simulação"),
		).toBeInTheDocument();
		expect(previewSrc("s", null)).toBe("/kiosk/preview?store=s");
	});
});
