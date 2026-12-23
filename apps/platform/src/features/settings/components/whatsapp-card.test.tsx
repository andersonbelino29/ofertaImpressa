import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDApiConnect } from "@/features/shell/whatsapp/api/dapi-connect";
import { CONNECTED, whatsappStatus } from "@/features/shell/whatsapp/testing";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { WhatsappCard } from "./whatsapp-card";

const toast = vi.hoisted(() => ({
	success: vi.fn(),
	error: vi.fn(),
	message: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/features/shell/whatsapp/api/dapi-connect", () => ({
	openDApiConnect: vi.fn(),
}));

const SESSION = {
	publishableKey: "pk_live_x",
	mode: "coexistence",
	webhookUrl: "https://api.example.com/v1/webhooks/dapi/abc",
	metadata: { organizationId: "o1" },
};

function setup(
	status: object,
	routes: NonNullable<Parameters<typeof mockFetch>[0]> = {},
	props: { canRead?: boolean; canManage?: boolean } = {},
) {
	const api = mockFetch({
		"GET /v1/whatsapp": () => ok(status),
		"POST /v1/whatsapp/connect-session": () => ok(SESSION),
		...routes,
	});
	renderWithProviders(
		<WhatsappCard
			canRead={props.canRead ?? true}
			canManage={props.canManage ?? true}
		/>,
	);
	return api;
}

describe("WhatsappCard", () => {
	beforeEach(() => {
		vi.mocked(openDApiConnect).mockReset();
	});

	it("only says the channel is not connected without permission to read", () => {
		const api = setup(whatsappStatus(), {}, { canRead: false });
		expect(screen.getByText("Envio externo não conectado")).toBeInTheDocument();
		expect(
			screen.getByText(/não tem permissão para ver o WhatsApp/i),
		).toBeInTheDocument();
		expect(api.requests).toHaveLength(0);
	});

	it("says it is not enabled when the server has no D-API credentials", async () => {
		setup(whatsappStatus({ configured: false }));
		expect(
			await screen.findByText(/ainda não está habilitado neste ambiente/),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Conectar WhatsApp" }),
		).not.toBeInTheDocument();
	});

	it("shows the load error", async () => {
		setup(whatsappStatus(), {
			"GET /v1/whatsapp": () => problem(500, "internal"),
		});
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível carregar o estado do WhatsApp.",
		);
	});

	it("connects in the chosen mode and waits for the webhook", async () => {
		vi.mocked(openDApiConnect).mockResolvedValue({ phoneNumber: null });
		const api = setup(whatsappStatus());
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("radio", { name: /Coexistência/ }),
		);
		await user.click(screen.getByRole("button", { name: "Conectar WhatsApp" }));
		await waitFor(() => expect(openDApiConnect).toHaveBeenCalledWith(SESSION));
		expect(api.last("POST", /connect-session$/)?.body).toEqual({
			mode: "coexistence",
		});
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Cadastro concluído. Aguardando a confirmação da D-API.",
			),
		);
	});

	it("does not treat a closed popup as a failure: the webhook decides", async () => {
		vi.mocked(openDApiConnect).mockRejectedValue(
			new Error("Conexão cancelada"),
		);
		setup(whatsappStatus());
		await userEvent.click(
			await screen.findByRole("button", { name: "Conectar WhatsApp" }),
		);
		await waitFor(() =>
			expect(toast.message).toHaveBeenCalledWith(
				"A janela foi fechada. Se você concluiu o cadastro, o estado atualiza em instantes.",
			),
		);
		expect(toast.error).not.toHaveBeenCalled();
	});

	it("toasts the API's refusal and never opens the popup", async () => {
		setup(whatsappStatus(), {
			"POST /v1/whatsapp/connect-session": () =>
				problem(409, "conflict", { title: "O WhatsApp já está conectado." }),
		});
		await userEvent.click(
			await screen.findByRole("button", { name: "Conectar WhatsApp" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		expect(openDApiConnect).not.toHaveBeenCalled();
	});

	it("shows a pending connection and refetches on demand", async () => {
		const api = setup(whatsappStatus({ status: "pending", mode: "normal" }));
		expect(await screen.findByText("Aguardando conexão")).toBeInTheDocument();
		expect(screen.getByText(/D-API ainda não confirmou/)).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Atualizar estado" }),
		);
		await waitFor(() =>
			expect(api.requests.filter((r) => r.method === "GET")).toHaveLength(2),
		);
	});

	it("shows the connected number and mode, and disconnects after confirming", async () => {
		const api = setup(CONNECTED, {
			"DELETE /v1/whatsapp": () =>
				ok(whatsappStatus({ status: "disconnected" })),
		});
		expect(await screen.findByText("WhatsApp conectado")).toBeInTheDocument();
		expect(screen.getByText("+5511999990000")).toBeInTheDocument();
		expect(screen.getByText("Modo normal")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Conectar WhatsApp" }),
		).not.toBeInTheDocument();
		const user = userEvent.setup();
		await user.click(screen.getByRole("button", { name: "Desconectar" }));
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Desconectar",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"WhatsApp desconectado. O histórico das conversas foi mantido.",
			),
		);
		expect(api.last("DELETE", /whatsapp$/)).toBeTruthy();
	});

	it("toasts a failed disconnect", async () => {
		setup(CONNECTED, {
			"DELETE /v1/whatsapp": () => problem(502, "whatsapp_unavailable"),
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Desconectar" }),
		);
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Desconectar",
			}),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("hides the actions from someone who can only read", async () => {
		setup(CONNECTED, {}, { canManage: false });
		expect(await screen.findByText("WhatsApp conectado")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Desconectar" }),
		).not.toBeInTheDocument();
		const other = setup(whatsappStatus(), {}, { canManage: false });
		expect(other).toBeTruthy();
		expect(
			await screen.findByText(
				"Peça a um administrador para conectar o número.",
			),
		).toBeInTheDocument();
	});
});
