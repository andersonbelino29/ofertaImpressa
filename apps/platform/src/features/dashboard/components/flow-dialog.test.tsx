import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { STORES } from "../testing";
import { CustomRange, DashboardToolbar } from "./dashboard-toolbar";
import { FlowDialog } from "./flow-dialog";

const MESSAGE = "Selecione a loja, a data e uma quantidade inteira válida.";

function renderDialog(existing: number | null, onSaved = vi.fn()) {
	const api = mockFetch({
		"GET /v1/stores": () => list(STORES),
		"GET /v1/analytics/store-flows": (req) =>
			ok({
				storeId: req.url.searchParams.get("storeId"),
				day: req.url.searchParams.get("day"),
				coupons: existing,
				updatedAt: null,
			}),
	});
	const onOpenChange = vi.fn();
	renderWithProviders(
		<FlowDialog
			open
			onOpenChange={onOpenChange}
			defaultStoreId="s1"
			today="2026-11-10"
			onSaved={onSaved}
		/>,
	);
	return { api, onSaved, onOpenChange };
}

const coupons = () =>
	screen.getByLabelText("Quantidade de clientes / cupons fiscais");

describe("FlowDialog", () => {
	it("pre-fills an existing value and warns that saving replaces it", async () => {
		renderDialog(1420);
		await waitFor(() => expect(coupons()).toHaveValue(1420));
		expect(
			screen.getByText(
				"Já existe um valor para esta loja e data. Salvar substituirá o valor anterior, sem somar.",
			),
		).toBeInTheDocument();
	});

	it("explains the coupon without a value and validates after blur", async () => {
		renderDialog(null);
		expect(
			await screen.findByText(
				/Cada cupom fiscal representa uma passagem pelo caixa/,
			),
		).toBeInTheDocument();
		expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument();
		await userEvent.type(coupons(), "-3");
		await userEvent.tab();
		expect(await screen.findByText(MESSAGE)).toBeInTheDocument();
	});

	it("puts the server error on the right field", async () => {
		const { api, onSaved } = renderDialog(null);
		api.on("PUT /v1/analytics/store-flows", () =>
			problem(400, "invalid_input", {
				errors: [{ path: "storeId", message: "Loja não encontrada." }],
			}),
		);
		await userEvent.type(coupons(), "10");
		await userEvent.click(screen.getByRole("button", { name: "Salvar fluxo" }));
		expect(await screen.findByText("Loja não encontrada.")).toBeInTheDocument();
		expect(onSaved).not.toHaveBeenCalled();
	});

	it("shows a generic error when the server gives no field", async () => {
		const { api } = renderDialog(null);
		api.on("PUT /v1/analytics/store-flows", () => problem(500, "internal"));
		await userEvent.type(coupons(), "10");
		await userEvent.click(screen.getByRole("button", { name: "Salvar fluxo" }));
		expect(
			await screen.findByText("Não foi possível salvar o fluxo."),
		).toBeInTheDocument();
	});

	it("says when the existing value cannot be read", async () => {
		mockFetch({
			"GET /v1/stores": () => list(STORES),
			"GET /v1/analytics/store-flows": () => problem(500, "internal"),
		});
		renderWithProviders(
			<FlowDialog
				open
				onOpenChange={vi.fn()}
				defaultStoreId="s1"
				today="2026-11-10"
				onSaved={vi.fn()}
			/>,
		);
		expect(
			await screen.findByText("Não foi possível consultar o fluxo existente."),
		).toBeInTheDocument();
		await userEvent.clear(screen.getByLabelText("Data"));
		await userEvent.type(screen.getByLabelText("Data"), "2026-11-09");
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
	});
});

describe("DashboardToolbar", () => {
	it("changes period and origin and shows the operational alerts", async () => {
		mockFetch({ "GET /v1/stores": () => list(STORES) });
		const onChange = vi.fn();
		renderWithProviders(
			<DashboardToolbar
				params={{
					period: "7d",
					from: null,
					to: null,
					store: "all",
					origin: "all",
				}}
				onChange={onChange}
				alerts={{ storesWithoutOffers: 2, inactiveKiosks: 1 }}
			/>,
		);
		await userEvent.click(screen.getByRole("combobox", { name: "Período" }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Personalizado" }),
		);
		expect(onChange).toHaveBeenCalledWith({ period: "custom" });
		await userEvent.click(
			screen.getByRole("combobox", { name: "Origem das impressões" }),
		);
		await userEvent.click(
			await screen.findByRole("option", { name: "Simulações" }),
		);
		expect(onChange).toHaveBeenCalledWith({ origin: "simulation" });
		await userEvent.click(
			screen.getByRole("button", { name: "Ver avisos operacionais" }),
		);
		expect(
			await screen.findByText(
				"2 lojas sem ofertas vigentes · 1 Totens inativos.",
			),
		).toBeInTheDocument();
	});

	it("edits the custom range", async () => {
		const onChange = vi.fn();
		renderWithProviders(
			<CustomRange
				from="2026-11-01"
				to="2026-11-10"
				invalid={false}
				onChange={onChange}
			/>,
		);
		expect(screen.getByText("Máximo de 366 dias")).toBeInTheDocument();
		await userEvent.clear(screen.getByLabelText("De"));
		expect(onChange).toHaveBeenCalledWith({ from: "" });
	});
});
