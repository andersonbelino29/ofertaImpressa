import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/api-error";
import type { RuntimeAdapter } from "../api/station-api";
import { renderWithProviders } from "../testing/render";
import type { StationSnapshot } from "../types";
import { KioskRuntime } from "./kiosk-runtime";

const snapshot = (
	overrides: Partial<StationSnapshot["offers"]> = {},
): StationSnapshot => ({
	kiosk: {
		id: "k-1",
		name: "Totem",
		code: "A1B2C3D4E5",
		paperWidth: 80,
		orientation: "vertical",
	},
	store: {
		id: "s-1",
		name: "Mercado Bom Preço",
		logoUrl: null,
		primaryColor: "#078738",
		secondaryColor: "#0bb34b",
	},
	layout: {
		style: "classic",
		title: "OFERTAS DO DIA",
		message: "Confira as ofertas que preparamos para você.",
		buttonLabel: "IMPRIMIR OFERTAS",
		primaryColor: "#078738",
		secondaryColor: "#0bb34b",
		logoUrl: null,
		source: "default",
	},
	offers: {
		promotions: 1,
		items: 3,
		categories: [],
		fingerprint: "fp-1",
		...overrides,
	},
	serverTime: "2025-08-01T12:00:00.000Z",
});

const recorded = {
	journeyId: "j",
	choice: "no" as const,
	newContact: false,
	receipt: { html: "<h1>OFERTAS</h1>", paperWidth: 80 as const },
};

function adapter(overrides: Partial<RuntimeAdapter> = {}): RuntimeAdapter {
	return {
		mode: "station",
		key: `test-${Math.random()}`,
		loadSnapshot: vi.fn(async () => snapshot()),
		record: vi.fn(async () => recorded),
		reportPrint: vi.fn(async () => undefined),
		...overrides,
	};
}

const problem = (status: number, code: string, title = code) =>
	new ApiError({ status, code, title });

let bridge: ReturnType<typeof vi.fn>;
beforeEach(() => {
	bridge = vi.fn(async () => ({ status: "submitted" }));
	window.ofertaHubStation = { printReceipt: bridge as never };
});
afterEach(() => {
	window.ofertaHubStation = undefined;
	vi.useRealTimers();
});

async function startJourney() {
	fireEvent.click(
		await screen.findByRole("button", { name: "IMPRIMIR OFERTAS" }),
	);
	await screen.findByText(
		"GOSTARIA DE RECEBER AS OFERTAS DIÁRIAS EM PRIMEIRA MÃO?",
	);
}

describe("KioskRuntime", () => {
	it("shows loading, then HOME with the counter and the footer", async () => {
		renderWithProviders(<KioskRuntime adapter={adapter()} badge="Simulação" />);
		expect(screen.getByText("Carregando ofertas...")).toBeInTheDocument();
		expect(await screen.findByText("OFERTAS DO DIA")).toBeInTheDocument();
		expect(screen.getByText("1 oferta • 3 itens")).toBeInTheDocument();
		expect(
			screen.getByText("Mercado Bom Preço • Totem A1B2C3D4E5"),
		).toBeInTheDocument();
		expect(screen.getByText("Simulação")).toBeInTheDocument();
	});

	it("NÃO records with the snapshot fingerprint, prints, reports and succeeds", async () => {
		const a = adapter();
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		expect(await screen.findByText("PRONTO!")).toBeInTheDocument();
		expect(
			screen.getByText("Suas ofertas estão sendo impressas."),
		).toBeInTheDocument();
		const input = vi.mocked(a.record).mock.calls[0]?.[0];
		expect(input).toMatchObject({ choice: "no", fingerprint: "fp-1" });
		expect(input?.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(bridge).toHaveBeenCalledWith({
			id: input?.id,
			html: "<h1>OFERTAS</h1>",
			paperWidth: 80,
		});
		expect(a.reportPrint).toHaveBeenCalledWith(input?.id, "submitted");
	});

	it("SIM fills the form with the on-screen keyboard and keypad", async () => {
		const a = adapter();
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "SIM" }));
		expect(
			await screen.findByText("RECEBA NOSSAS OFERTAS"),
		).toBeInTheDocument();
		const submit = screen.getByRole("button", { name: "IMPRIMIR OFERTAS" });
		expect(submit).toBeDisabled();

		fireEvent.click(screen.getByLabelText("Nome"));
		const keyboard = screen.getByRole("dialog", { name: "DIGITE SEU NOME" });
		for (const letter of ["A", "N", "A"])
			fireEvent.click(screen.getByRole("button", { name: letter }));
		fireEvent.click(screen.getByRole("button", { name: "ESPAÇO" }));
		fireEvent.click(screen.getByRole("button", { name: "Ç" }));
		fireEvent.click(screen.getByRole("button", { name: "APAGAR" }));
		expect(keyboard).toHaveTextContent("ANA");
		fireEvent.click(screen.getByRole("button", { name: "OK" }));
		expect(screen.getByLabelText("Nome")).toHaveValue("ANA ");

		fireEvent.click(screen.getByLabelText("WhatsApp"));
		const ok = screen.getByRole("button", { name: "OK" });
		for (const digit of "489999912345")
			fireEvent.click(screen.getByRole("button", { name: digit }));
		expect(ok).toBeEnabled();
		fireEvent.click(ok);
		expect(screen.getByLabelText("WhatsApp")).toHaveValue("(48) 99999-1234");

		fireEvent.click(screen.getByRole("checkbox"));
		expect(submit).toBeEnabled();
		fireEvent.click(submit);
		await screen.findByText("PRONTO!");
		expect(a.record).toHaveBeenCalledWith(
			expect.objectContaining({
				choice: "yes",
				name: "ANA",
				whatsapp: "48999991234",
				consent: true,
			}),
		);
	});

	it("BACK returns to the question; the keypad closes with ✕", async () => {
		renderWithProviders(<KioskRuntime adapter={adapter()} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "SIM" }));
		fireEvent.click(await screen.findByLabelText("WhatsApp"));
		fireEvent.click(screen.getByRole("button", { name: "APAGAR" }));
		fireEvent.click(screen.getByRole("button", { name: "Fechar teclado" }));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "← VOLTAR" }));
		expect(
			screen.getByRole("button", { name: "JÁ SOU CADASTRADO" }),
		).toBeInTheDocument();
	});

	it("offers changed → HOME with the alert and a fresh snapshot", async () => {
		const a = adapter({
			record: vi.fn(async () => {
				throw problem(409, "offers_changed");
			}),
		});
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "JÁ SOU CADASTRADO" }));
		expect(
			await screen.findByText(
				"As ofertas foram atualizadas. Toque novamente para imprimir as ofertas atuais.",
			),
		).toBeInTheDocument();
		expect(screen.getByText("OFERTAS DO DIA")).toBeInTheDocument();
		await waitFor(() => expect(a.loadSnapshot).toHaveBeenCalledTimes(2));
		fireEvent.click(screen.getByRole("button", { name: "Fechar aviso" }));
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("a failed save keeps the journey id for the retry", async () => {
		const record = vi
			.fn()
			.mockRejectedValueOnce(
				new ApiError({ status: 0, code: "network_error", title: "x" }),
			)
			.mockResolvedValueOnce(recorded);
		const a = adapter({ record });
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		expect(
			await screen.findByText(
				"Não foi possível salvar sua resposta. Tente novamente.",
			),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		await screen.findByText("PRONTO!");
		expect(record.mock.calls[0]?.[0].id).toBe(record.mock.calls[1]?.[0].id);
	});

	it("no offers (409 conflict) → HOME with the alert; print failure → alert", async () => {
		const a = adapter({
			record: vi.fn(async () => {
				throw problem(409, "conflict");
			}),
		});
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		expect(
			await screen.findByText(
				"A loja não possui ofertas vigentes para imprimir.",
			),
		).toBeInTheDocument();
	});

	it("print failure shows the alert and reports failed", async () => {
		bridge.mockResolvedValue({ status: "failed" });
		const a = adapter();
		renderWithProviders(<KioskRuntime adapter={a} />);
		await startJourney();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		expect(
			await screen.findByText("Não foi possível preparar a impressão."),
		).toBeInTheDocument();
		expect(a.reportPrint).toHaveBeenCalledWith(expect.any(String), "failed");
	});

	it("401 of the station goes back to /totem (snapshot or journey)", async () => {
		const onUnauthorized = vi.fn();
		renderWithProviders(
			<KioskRuntime
				adapter={adapter({
					loadSnapshot: vi.fn(async () => {
						throw problem(401, "unauthenticated", "Estação não autorizada.");
					}),
				})}
				onUnauthorized={onUnauthorized}
			/>,
		);
		await waitFor(() => expect(onUnauthorized).toHaveBeenCalled());
		expect(screen.getByText("Totem indisponível")).toBeInTheDocument();
		expect(screen.getByText("Estação não autorizada.")).toBeInTheDocument();

		const second = vi.fn();
		renderWithProviders(
			<KioskRuntime
				adapter={adapter({
					record: vi.fn(async () => {
						throw problem(401, "unauthenticated");
					}),
				})}
				onUnauthorized={second}
			/>,
		);
		await startJourney();
		fireEvent.click(
			screen.getAllByRole("button", { name: "NÃO" })[0] as HTMLElement,
		);
		await waitFor(() => expect(second).toHaveBeenCalled());
	});

	it("unavailable (network) with retry; no offers screen", async () => {
		const loadSnapshot = vi
			.fn()
			.mockRejectedValueOnce(
				new ApiError({ status: 0, code: "network_error", title: "x" }),
			)
			.mockResolvedValue(snapshot({ items: 0, promotions: 0 }));
		renderWithProviders(
			<KioskRuntime adapter={adapter({ mode: "preview", loadSnapshot })} />,
		);
		expect(
			await screen.findByText("Não foi possível carregar o Totem."),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
		expect(
			await screen.findByText("Nenhuma oferta ativa agora"),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Cadastre uma promoção para esta loja no painel administrativo.",
			),
		).toBeInTheDocument();
	});

	it("refetches when the screen becomes visible", async () => {
		const a = adapter();
		renderWithProviders(<KioskRuntime adapter={a} />);
		await screen.findByText("OFERTAS DO DIA");
		act(() => {
			document.dispatchEvent(new Event("visibilitychange"));
		});
		await waitFor(() => expect(a.loadSnapshot).toHaveBeenCalledTimes(2));
	});

	async function flush(ms = 0) {
		await act(async () => {
			await vi.advanceTimersByTimeAsync(ms);
		});
	}

	async function startWithFakeTimers() {
		vi.useFakeTimers();
		renderWithProviders(<KioskRuntime adapter={adapter()} />);
		await flush();
		await flush();
		fireEvent.click(screen.getByRole("button", { name: "IMPRIMIR OFERTAS" }));
		await flush();
		expect(
			screen.getByText(
				"GOSTARIA DE RECEBER AS OFERTAS DIÁRIAS EM PRIMEIRA MÃO?",
			),
		).toBeInTheDocument();
	}

	it("returns to HOME after 60 s of inactivity on the question", async () => {
		await startWithFakeTimers();
		await flush(59_000);
		expect(
			screen.queryByRole("button", { name: "IMPRIMIR OFERTAS" }),
		).toBeNull();
		await flush(1_000);
		expect(
			screen.getByRole("button", { name: "IMPRIMIR OFERTAS" }),
		).toBeInTheDocument();
	});

	it("returns to HOME 5 s after success", async () => {
		await startWithFakeTimers();
		fireEvent.click(screen.getByRole("button", { name: "NÃO" }));
		await flush();
		await flush();
		expect(screen.getByText("PRONTO!")).toBeInTheDocument();
		await flush(5_000);
		expect(screen.getByText("OFERTAS DO DIA")).toBeInTheDocument();
	});
});
