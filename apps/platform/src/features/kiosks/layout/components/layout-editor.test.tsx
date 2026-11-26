import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { layoutView, STORES } from "../../testing";
import { KioskLayoutEditor } from "./layout-editor";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

function api(view = layoutView()) {
	return mockFetch({
		"GET /v1/stores": () => list(STORES),
		"GET /v1/kiosk-layouts": () => ok(view),
		"PUT /v1/kiosk-layouts": () => ok({ id: "l-1" }),
		"POST /v1/uploads/logos": () =>
			ok({ url: "https://cdn/new-logo.png", key: "k" }),
	});
}

describe("KioskLayoutEditor", () => {
	it("renders the live preview with the same HOME as the Totem", async () => {
		api();
		const user = userEvent.setup();
		renderWithProviders(<KioskLayoutEditor storeId="s-1" />);
		const preview = await screen.findByTestId("layout-preview");
		expect(
			within(preview).getByRole("heading", { name: "OFERTAS DO DIA" }),
		).toBeInTheDocument();
		expect(
			within(preview).getByRole("button", { name: "IMPRIMIR OFERTAS" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Usando as cores da loja e os textos padrão"),
		).toBeInTheDocument();
		await user.clear(screen.getByLabelText("Título principal"));
		await user.type(screen.getByLabelText("Título principal"), "SUPER SEMANA");
		expect(
			within(preview).getByRole("heading", { name: "SUPER SEMANA" }),
		).toBeInTheDocument();
		expect(screen.getByText("12/48")).toBeInTheDocument();
		fireEvent.change(
			screen.getAllByLabelText("Cor de apoio")[0] as HTMLElement,
			{
				target: { value: "#ffd400" },
			},
		);
		const frame = preview.querySelector(
			"[data-slot='kiosk-frame']",
		) as HTMLElement;
		expect(frame.style.getPropertyValue("--kiosk-button")).toBe("#ffd400");
		expect(frame.style.getPropertyValue("--kiosk-button-ink")).toBe("#102c20");
		expect(screen.getByRole("link", { name: /Simular Totem/ })).toHaveAttribute(
			"href",
			"/kiosks/simulate?store=s-1",
		);
	});

	it("saves the store default and confirms", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<KioskLayoutEditor storeId="s-1" />);
		await user.clear(await screen.findByLabelText("Texto do botão"));
		await user.type(screen.getByLabelText("Texto do botão"), "QUERO OFERTAS");
		await user.click(
			screen.getByRole("button", { name: "Salvar layout do Totem" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Layout salvo. O Totem recebe a alteração na próxima atualização.",
			),
		);
		expect(mock.last("PUT", /kiosk-layouts/)?.body).toEqual({
			storeId: "s-1",
			kioskId: null,
			style: "classic",
			title: "OFERTAS DO DIA",
			message: "Confira as ofertas que preparamos para você.",
			buttonLabel: "QUERO OFERTAS",
			primaryColor: "#078738",
			secondaryColor: "#0bb34b",
			logoUrl: null,
		});
	});

	it("refuses an empty title or button with the MVP message", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<KioskLayoutEditor storeId="s-1" kioskId="k-1" />);
		expect(
			await screen.findByText("Personalização deste dispositivo."),
		).toBeInTheDocument();
		await user.clear(screen.getByLabelText("Título principal"));
		await user.click(
			screen.getByRole("button", { name: "Salvar layout do Totem" }),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith("Preencha o título e o botão."),
		);
		expect(mock.last("PUT", /kiosk-layouts/)).toBeUndefined();
	});

	it("uploads a logo, then goes back to the store logo", async () => {
		const mock = api(layoutView({ source: "kiosk" }));
		const user = userEvent.setup();
		renderWithProviders(<KioskLayoutEditor storeId="s-2" kioskId="k-1" />);
		expect(
			await screen.findByText("Layout próprio deste Totem"),
		).toBeInTheDocument();
		const file = new File(["png"], "logo.png", { type: "image/png" });
		await user.upload(screen.getByLabelText("Enviar logo"), file);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Logo enviada. Salve o layout para aplicar.",
			),
		);
		await user.click(
			screen.getByRole("button", { name: "Salvar layout do Totem" }),
		);
		await waitFor(() =>
			expect(mock.last("PUT", /kiosk-layouts/)?.body).toMatchObject({
				kioskId: "k-1",
				logoUrl: "https://cdn/new-logo.png",
			}),
		);
		await user.click(
			await screen.findByRole("button", { name: /Usar logo padrão da loja/ }),
		);
		await user.click(
			screen.getByRole("button", { name: "Salvar layout do Totem" }),
		);
		await waitFor(() =>
			expect(mock.last("PUT", /kiosk-layouts/)?.body).toMatchObject({
				logoUrl: null,
			}),
		);
	});

	it("puts server field errors on the form and toasts the rest", async () => {
		const mock = api();
		mock.on("PUT /v1/kiosk-layouts", () =>
			problem(400, "invalid_input", {
				errors: [{ path: "title", message: "Use até 48 caracteres." }],
			}),
		);
		mock.on("POST /v1/uploads/logos", () => problem(400, "invalid_input"));
		const user = userEvent.setup();
		renderWithProviders(<KioskLayoutEditor storeId="s-1" />);
		await user.click(
			await screen.findByRole("button", { name: "Salvar layout do Totem" }),
		);
		expect(
			await screen.findByText("Use até 48 caracteres."),
		).toBeInTheDocument();
		await user.upload(
			screen.getByLabelText("Enviar logo"),
			new File(["x"], "l.png", { type: "image/png" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		mock.on("PUT /v1/kiosk-layouts", () => problem(500, "internal"));
		await user.click(
			screen.getByRole("button", { name: "Salvar layout do Totem" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
	});

	it("shows the load error", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/kiosk-layouts": () => problem(404, "not_found"),
		});
		renderWithProviders(<KioskLayoutEditor storeId="s-1" />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});
});
