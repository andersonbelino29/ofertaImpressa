import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { kiosk } from "../testing";
import { KioskCard } from "./kiosk-card";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const all = () => true;
const readOnly = (permission: string) => permission === "kiosk:read";

function renderCard(
	data = kiosk(),
	can: (permission: string) => boolean = all,
) {
	return renderWithProviders(
		<KioskCard kiosk={data} storeName="Mercado Centro" can={can} />,
	);
}

describe("KioskCard", () => {
	it("shows status, store, code placeholder, last communication and links", () => {
		renderCard();
		const card = screen.getByRole("article", { name: "Totem Entrada" });
		expect(within(card).getByText("Aguardando ativação")).toBeInTheDocument();
		expect(within(card).getByText("Mercado Centro")).toBeInTheDocument();
		expect(
			within(card).getByText("Código gerado na ativação"),
		).toBeInTheDocument();
		expect(
			within(card).getByText("Última comunicação: Sem registro"),
		).toBeInTheDocument();
		expect(
			within(card).getByRole("link", { name: /Configurar layout/ }),
		).toHaveAttribute("href", "/kiosks/k-1/layout");
		expect(within(card).getByRole("link", { name: /Simular/ })).toHaveAttribute(
			"href",
			"/kiosks/simulate?store=s-1&kiosk=k-1",
		);
		expect(card.querySelector("svg[data-active='false']")).not.toBeNull();
	});

	it("activates in homologation with plan and payment and shows the code", async () => {
		const api = mockFetch({
			"POST /v1/kiosks/k-1/activate": () =>
				ok(kiosk({ status: "active", code: "A1B2C3D4E5" })),
		});
		const user = userEvent.setup();
		renderCard();
		await user.click(screen.getByRole("button", { name: /Ativar Totem/ }));
		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByText(
				"AMBIENTE DE HOMOLOGAÇÃO — nenhuma cobrança real será realizada nesta etapa.",
			),
		).toBeInTheDocument();
		await user.click(within(dialog).getByLabelText("Plano Anual"));
		await user.click(within(dialog).getByLabelText("Cartão de crédito"));
		await user.click(
			within(dialog).getByRole("button", {
				name: "CONFIRMAR ATIVAÇÃO DE TESTE",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Totem ativado em homologação. Código gerado: A1B2C3D4E5",
			),
		);
		expect(api.last("POST", /activate$/)?.body).toEqual({
			plan: "annual",
			paymentMethod: "credit_card",
		});
	});

	it("shows the API error of a failed activation", async () => {
		mockFetch({
			"POST /v1/kiosks/k-1/activate": () => problem(409, "invalid_transition"),
		});
		const user = userEvent.setup();
		renderCard();
		await user.click(screen.getByRole("button", { name: /Ativar Totem/ }));
		await user.click(
			await screen.findByRole("button", {
				name: "CONFIRMAR ATIVAÇÃO DE TESTE",
			}),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("deletes a pending kiosk after confirmation", async () => {
		const api = mockFetch({
			"DELETE /v1/kiosks/k-1": () => new Response(null, { status: 204 }),
		});
		const user = userEvent.setup();
		renderCard();
		await user.click(screen.getByRole("button", { name: "Mais ações" }));
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		await user.click(
			await screen.findByRole("button", { name: "SIM, EXCLUIR" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Cadastro excluído com sucesso.",
			),
		);
		expect(api.last("DELETE", /k-1$/)).toBeDefined();
	});

	it("inactivates an active kiosk and reactivates an inactive one", async () => {
		const api = mockFetch({
			"POST /v1/kiosks/k-1/status": (request) =>
				ok(kiosk({ status: (request.body as { status: "active" }).status })),
		});
		const user = userEvent.setup();
		const view = renderCard(
			kiosk({
				status: "active",
				code: "A1B2C3D4E5",
				lastSeenAt: "2026-11-10T15:05:00.000Z",
			}),
		);
		expect(screen.getByText("Código A1B2C3D4E5")).toBeInTheDocument();
		expect(
			screen.getByText("Última comunicação: 10/11/2026, 12:05"),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Mais ações" }));
		await user.click(await screen.findByRole("menuitem", { name: "Inativar" }));
		await user.click(await screen.findByRole("button", { name: "Inativar" }));
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Totem inativado."),
		);
		view.unmount();

		renderCard(kiosk({ status: "inactive", code: "A1B2C3D4E5" }));
		await user.click(screen.getByRole("button", { name: "Mais ações" }));
		await user.click(await screen.findByRole("menuitem", { name: "Ativar" }));
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Totem habilitado."),
		);
		expect(api.last("POST", /status$/)?.body).toEqual({ status: "active" });
	});

	it("hides write actions without permission", async () => {
		const user = userEvent.setup();
		renderCard(kiosk(), readOnly);
		expect(
			screen.queryByRole("button", { name: /Ativar Totem/ }),
		).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Mais ações" }));
		expect(
			await screen.findByRole("menuitem", { name: "Visualizar" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Excluir" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Editar" }),
		).not.toBeInTheDocument();
	});
});

describe("InstallPanel (from the card)", () => {
	it("generates the code, copies it and releases the device", async () => {
		const user = userEvent.setup();
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText },
			configurable: true,
		});
		let linked = true;
		mockFetch({
			"GET /v1/kiosks/k-1/installation": () =>
				ok(
					linked
						? {
								activatedAt: "2026-11-10T15:00:00.000Z",
								lastSeenAt: null,
								appVersion: "2.2.0",
							}
						: null,
				),
			"POST /v1/kiosks/k-1/pairing-code": () =>
				ok({
					code: "0123456789ABCDEF0123456789ABCDEF",
					expiresAt: "2026-11-10T15:10:09.000Z",
				}),
			"DELETE /v1/kiosks/k-1/installation": () => {
				linked = false;
				return new Response(null, { status: 204 });
			},
		});
		renderCard(kiosk({ status: "active", code: "A1B2C3D4E5" }));
		await user.click(
			screen.getByRole("button", { name: "Instalar no equipamento" }),
		);
		expect(
			await screen.findByText(
				"Equipamento vinculado em 10/11/2026, 12:00 · versão 2.2.0",
			),
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: /Gerar código de instalação/ }),
		);
		expect(
			await screen.findByDisplayValue("0123456789ABCDEF0123456789ABCDEF"),
		).toBeInTheDocument();
		expect(
			screen.getByText("Válido até 12:10:09. Um equipamento por Totem."),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Copiar código" }));
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Código copiado."),
		);
		expect(writeText).toHaveBeenCalledWith("0123456789ABCDEF0123456789ABCDEF");

		await user.click(
			screen.getByRole("button", { name: /Liberar para troca de equipamento/ }),
		);
		expect(
			await screen.findByText("Desvincular o equipamento atual?"),
		).toBeInTheDocument();
		await user.click(
			screen.getByRole("button", { name: "Liberar equipamento" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Equipamento liberado. Gere um novo código de instalação.",
			),
		);
		expect(
			await screen.findByText("Nenhum equipamento vinculado."),
		).toBeInTheDocument();
	});

	it("asks to activate first and reports copy and API failures", async () => {
		const user = userEvent.setup();
		Object.defineProperty(navigator, "clipboard", {
			value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
			configurable: true,
		});
		const api = mockFetch({
			"GET /v1/kiosks/k-.*/installation": () => ok(null),
			"POST /v1/kiosks/k-2/pairing-code": () =>
				ok({ code: "C".repeat(32), expiresAt: "2026-11-10T15:10:09.000Z" }),
		});
		const view = renderCard();
		await user.click(
			screen.getByRole("button", { name: "Instalar no equipamento" }),
		);
		expect(
			await screen.findByText(
				"Ative o Totem para gerar o código de instalação.",
			),
		).toBeInTheDocument();
		view.unmount();

		renderCard(kiosk({ id: "k-2", status: "active" }));
		await user.click(
			screen.getByRole("button", { name: "Instalar no equipamento" }),
		);
		await user.click(
			await screen.findByRole("button", { name: /Gerar código de instalação/ }),
		);
		await user.click(
			await screen.findByRole("button", { name: "Copiar código" }),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Selecione o código acima e copie manualmente.",
			),
		);
		api.on("POST /v1/kiosks/k-2/pairing-code", () => problem(409, "conflict"));
		await user.click(screen.getByRole("button", { name: /Gerar novo código/ }));
		await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(2));
	});
});
