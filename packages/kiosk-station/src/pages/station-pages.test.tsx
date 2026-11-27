import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/api-error";
import { createStationApi } from "../api/station-api";
import {
	readCredentials,
	STATION_STORAGE_KEY,
	writeCredentials,
} from "../model/credentials";
import { mockFetch, ok, sessionApiFromFetch } from "../testing/fetch-mock";
import { renderWithProviders } from "../testing/render";
import { KioskPreviewPage } from "./kiosk-preview-page";
import { KioskStationPage } from "./kiosk-station-page";
import { TotemActivationPage } from "./totem-activation-page";

beforeEach(() => {
	localStorage.clear();
	cleanup();
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	localStorage.clear();
});

describe("TotemActivationPage", () => {
	it("goes straight to /kiosk when already activated", async () => {
		const onAlreadyActivated = vi.fn();
		writeCredentials({ installationId: "i", secret: "b".repeat(64) });
		renderWithProviders(
			<TotemActivationPage onAlreadyActivated={onAlreadyActivated} />,
		);
		await waitFor(() => expect(onAlreadyActivated).toHaveBeenCalled());
	});

	it("shows the server message, or a generic one offline", async () => {
		const onActivated = vi.fn();
		const api = createStationApi("http://station.test");
		const activate = vi
			.spyOn(api, "activate")
			.mockRejectedValueOnce(
				new ApiError({
					status: 400,
					code: "invalid_input",
					title: "Invalid input",
					errors: [
						{
							path: "code",
							message:
								"Código de instalação inválido ou expirado. Gere outro no administrativo.",
						},
					],
				}),
			)
			.mockRejectedValueOnce(
				new ApiError({ status: 0, code: "network_error", title: "x" }),
			);
		renderWithProviders(
			<TotemActivationPage api={api} onActivated={onActivated} />,
		);
		fireEvent.change(await screen.findByLabelText("Código de instalação"), {
			target: { value: "X" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Ativar este Totem" }));
		expect(
			await screen.findByText(
				"Código de instalação inválido ou expirado. Gere outro no administrativo.",
			),
		).toBeInTheDocument();
		expect(activate).toHaveBeenCalledTimes(1);
		fireEvent.click(screen.getByRole("button", { name: "Ativar este Totem" }));
		expect(
			await screen.findByText("Não foi possível ativar o equipamento."),
		).toBeInTheDocument();
		expect(onActivated).not.toHaveBeenCalled();
		expect(localStorage.getItem(STATION_STORAGE_KEY)).toBeNull();
	});

	it("surfaces status, code and API when debugErrors is on", async () => {
		const api = createStationApi("http://station.test");
		vi.spyOn(api, "activate").mockRejectedValue(
			new ApiError({ status: 0, code: "network_error", title: "x" }),
		);
		renderWithProviders(
			<TotemActivationPage
				api={api}
				apiUrl="https://api-hml.example"
				debugErrors
			/>,
		);
		fireEvent.change(await screen.findByLabelText("Código de instalação"), {
			target: { value: "X" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Ativar este Totem" }));
		expect(
			await screen.findByText(/status=0 code=network_error/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/API=https:\/\/api-hml\.example/),
		).toBeInTheDocument();
	});

	it("activates with an uppercased code and stores the credential", async () => {
		const onActivated = vi.fn();
		const api = createStationApi("http://station.test");
		const activate = vi.spyOn(api, "activate").mockResolvedValue({
			kioskId: "k",
			kioskName: "Totem",
			storeName: "Loja",
		});
		renderWithProviders(
			<TotemActivationPage api={api} onActivated={onActivated} />,
		);
		const submit = await screen.findByRole("button", {
			name: "Ativar este Totem",
		});
		expect(submit).toBeDisabled();
		fireEvent.change(screen.getByLabelText("Código de instalação"), {
			target: { value: "ab12cd" },
		});
		expect(screen.getByLabelText("Código de instalação")).toHaveValue("AB12CD");
		fireEvent.click(submit);
		await waitFor(() => expect(onActivated).toHaveBeenCalled());
		expect(activate.mock.calls[0]?.[0]).toMatchObject({ code: "AB12CD" });
		expect(readCredentials()).toMatchObject({
			kioskId: "k",
			storeName: "Loja",
		});
	});
});

describe("KioskStationPage", () => {
	it("sends a device without credential to /totem", async () => {
		const onNeedActivation = vi.fn();
		renderWithProviders(
			<KioskStationPage onNeedActivation={onNeedActivation} />,
		);
		await waitFor(() => expect(onNeedActivation).toHaveBeenCalled());
	});

	it("runs the station with the stored credential", async () => {
		writeCredentials({ installationId: "inst", secret: "c".repeat(64) });
		const api = createStationApi("http://station.test");
		mockFetch({
			"GET /v1/station/snapshot": () =>
				ok({
					kiosk: null,
					store: {
						id: "s",
						name: "Loja",
						logoUrl: null,
						primaryColor: "#078738",
						secondaryColor: "#0bb34b",
					},
					layout: {
						style: "minimal",
						title: "OFERTAS",
						message: "",
						buttonLabel: "IMPRIMIR",
						primaryColor: "#078738",
						secondaryColor: "#0bb34b",
						logoUrl: null,
						source: "default",
					},
					offers: { promotions: 2, items: 5, categories: [], fingerprint: "f" },
					serverTime: "2025-08-01T12:00:00.000Z",
				}),
		});
		renderWithProviders(<KioskStationPage api={api} appVersion="totem-test" />);
		expect(await screen.findByText("2 ofertas • 5 itens")).toBeInTheDocument();
	});
});

describe("KioskPreviewPage", () => {
	const apiClient = sessionApiFromFetch();

	it("asks for a store when none is given", () => {
		renderWithProviders(<KioskPreviewPage apiClient={apiClient} />);
		expect(
			screen.getByText("Selecione uma loja para simular o Totem."),
		).toBeInTheDocument();
	});

	it("loads the simulation snapshot with the Simulação badge", async () => {
		mockFetch({
			"GET /v1/kiosks/simulation/snapshot": () =>
				ok({
					kiosk: null,
					store: {
						id: "s",
						name: "Loja",
						logoUrl: null,
						primaryColor: "#078738",
						secondaryColor: "#0bb34b",
					},
					layout: {
						style: "contrast",
						title: "OFERTAS",
						message: "Olá",
						buttonLabel: "IMPRIMIR",
						primaryColor: "#078738",
						secondaryColor: "#0bb34b",
						logoUrl: "https://cdn.test/logo.png",
						source: "store",
					},
					offers: { promotions: 1, items: 1, categories: [], fingerprint: "f" },
					serverTime: "2025-08-01T12:00:00.000Z",
				}),
		});
		renderWithProviders(
			<KioskPreviewPage storeId="s" kioskId="k" apiClient={apiClient} />,
		);
		expect(await screen.findByText("1 oferta • 1 item")).toBeInTheDocument();
		expect(screen.getByText("Simulação")).toBeInTheDocument();
		expect(screen.getAllByText("Loja").length).toBeGreaterThan(0);
	});
});
