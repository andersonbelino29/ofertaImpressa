import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { emptyKioskForm, kioskToForm } from "../model/kiosk-form";
import { kiosk, STORES } from "../testing";
import { KioskForm } from "./kiosk-form";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

describe("KioskForm", () => {
	it("shows errors only after leaving a field", async () => {
		mockFetch({ "GET /v1/stores": () => list(STORES) });
		const user = userEvent.setup();
		renderWithProviders(<KioskForm defaultValues={emptyKioskForm()} />);
		expect(
			screen.queryByText("Informe o nome do Totem."),
		).not.toBeInTheDocument();
		await user.click(screen.getByLabelText("Nome do Totem"));
		await user.tab();
		expect(
			await screen.findByText("Informe o nome do Totem."),
		).toBeInTheDocument();
		await user.clear(screen.getByLabelText("Polegadas do Totem"));
		await user.type(screen.getByLabelText("Polegadas do Totem"), "300");
		await user.tab();
		expect(
			await screen.findByText("Informe entre 7 e 100 polegadas."),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"O Totem será criado aguardando ativação e sem código. O código será gerado somente após a ativação/licenciamento.",
			),
		).toBeInTheDocument();
	});

	it("creates the kiosk and opens it", async () => {
		const api = mockFetch({
			"GET /v1/stores": () => list(STORES),
			"POST /v1/kiosks": () => ok(kiosk({ id: "k-9" })),
		});
		const user = userEvent.setup();
		renderWithProviders(<KioskForm defaultValues={emptyKioskForm()} />);
		await user.type(screen.getByLabelText("Nome do Totem"), "Totem Caixa");
		await user.click(
			screen.getByRole("combobox", { name: "Loja (Nome Fantasia)" }),
		);
		await user.click(
			await screen.findByRole("option", { name: "Mercado Bairro" }),
		);
		await user.click(
			screen.getByRole("combobox", { name: "Largura do papel" }),
		);
		await user.click(await screen.findByRole("option", { name: "58 mm" }));
		await user.click(screen.getByRole("button", { name: "Cadastrar Totem" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/kiosks/k-9"),
		);
		expect(api.last("POST", /\/v1\/kiosks$/)?.body).toEqual({
			name: "Totem Caixa",
			storeId: "s-2",
			printerModel: "Epson TM-T20X",
			screenInches: 15.6,
			orientation: "vertical",
			paperWidth: 58,
		});
		expect(toast.success).toHaveBeenCalledWith(
			"Totem cadastrado aguardando ativação.",
		);
	});

	it("puts the server error on the store field", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"POST /v1/kiosks": () =>
				problem(400, "invalid_input", {
					errors: [
						{
							path: "storeId",
							message: "Selecione uma loja ativa.",
							code: "inactive",
						},
					],
				}),
		});
		const user = userEvent.setup();
		renderWithProviders(
			<KioskForm defaultValues={{ ...emptyKioskForm("s-1"), name: "Totem" }} />,
		);
		await user.click(screen.getByRole("button", { name: "Cadastrar Totem" }));
		expect(
			await screen.findByText("Selecione uma loja ativa."),
		).toBeInTheDocument();
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("edits with the read-only code and toasts other errors", async () => {
		const api = mockFetch({
			"GET /v1/stores": () => list(STORES),
			"PATCH /v1/kiosks/k-1": () => ok(kiosk({ name: "Novo nome" })),
		});
		const user = userEvent.setup();
		const data = kiosk({ status: "active", code: "A1B2C3D4E5" });
		renderWithProviders(
			<KioskForm
				kioskId="k-1"
				code={data.code}
				defaultValues={kioskToForm(data)}
			/>,
		);
		expect(screen.getByDisplayValue("A1B2C3D4E5")).toHaveAttribute("readonly");
		await user.clear(screen.getByLabelText("Nome do Totem"));
		await user.type(screen.getByLabelText("Nome do Totem"), "Novo nome");
		await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/kiosks/k-1"),
		);
		expect(api.last("PATCH", /k-1$/)?.body).toMatchObject({
			name: "Novo nome",
		});

		api.on("PATCH /v1/kiosks/k-1", () => problem(500, "internal"));
		await user.type(screen.getByLabelText("Nome do Totem"), "!");
		await user.click(screen.getByRole("button", { name: "Salvar alterações" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("asks before discarding changes", async () => {
		mockFetch({ "GET /v1/stores": () => list(STORES) });
		const user = userEvent.setup();
		renderWithProviders(<KioskForm defaultValues={emptyKioskForm()} />);
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(routerSpy.push).toHaveBeenCalledWith("/kiosks");
		await user.type(screen.getByLabelText("Nome do Totem"), "X");
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		await user.click(await screen.findByRole("button", { name: "Descartar" }));
		expect(routerSpy.push).toHaveBeenCalledTimes(2);
	});
});
