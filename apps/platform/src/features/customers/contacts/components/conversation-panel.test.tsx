import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
	CONNECTED,
	whatsappStatus,
	whatsappTemplate,
} from "@/features/shell/whatsapp/testing";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { contactFixture, messageFixture } from "../testing";
import { ConversationPanel } from "./conversation-panel";

const toast = vi.hoisted(() => ({
	success: vi.fn(),
	error: vi.fn(),
	message: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const CONTACT = contactFixture({ id: "c1" });
const APPROVED = whatsappTemplate();
const PENDING = whatsappTemplate({
	id: "0190a000-0000-7000-8000-0000000000t2",
	name: "ainda_em_analise",
	status: "pending",
});

const hoursAgo = (hours: number) =>
	new Date(Date.now() - hours * 3_600_000).toISOString();
const inbound = (createdAt: string) =>
	messageFixture({
		id: "m-in",
		direction: "inbound",
		status: "received",
		body: "Oi, tem picanha?",
		createdAt,
	});

function setup(
	options: {
		status?: object;
		messages?: object[];
		templates?: object[];
		canSend?: boolean;
		routes?: NonNullable<Parameters<typeof mockFetch>[0]>;
	} = {},
) {
	const api = mockFetch({
		"GET /v1/whatsapp": () => ok(options.status ?? whatsappStatus()),
		"GET /v1/whatsapp/templates": () =>
			ok(options.templates ?? [APPROVED, PENDING]),
		"GET /v1/conversations/c1/messages": () => ok(options.messages ?? []),
		"POST /v1/conversations/c1/messages": () => ok(messageFixture()),
		...options.routes,
	});
	renderWithProviders(
		<ConversationPanel contact={CONTACT} canSend={options.canSend ?? true} />,
	);
	return api;
}

describe("ConversationPanel", () => {
	it("is simulated while WhatsApp is not connected: free text always goes", async () => {
		const api = setup();
		expect(
			await screen.findByText(/Simulação: nenhuma mensagem é enviada/),
		).toBeInTheDocument();
		const user = userEvent.setup();
		await user.type(screen.getByLabelText("Digite uma mensagem..."), "Oi");
		await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
		await waitFor(() =>
			expect(api.last("POST", /messages$/)?.body).toEqual({ body: "Oi" }),
		);
		expect(
			api.requests.some((r) => r.url.pathname.endsWith("/templates")),
		).toBe(false);
	});

	it("sends free text within 24h of the customer's last message", async () => {
		const api = setup({
			status: CONNECTED,
			messages: [inbound(hoursAgo(2))],
		});
		expect(
			await screen.findByText("Enviado pelo WhatsApp da loja."),
		).toBeInTheDocument();
		expect(await screen.findByText("Oi, tem picanha?")).toBeInTheDocument();
		await userEvent.type(
			screen.getByLabelText("Digite uma mensagem..."),
			"Tem!",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Enviar mensagem" }),
		);
		await waitFor(() =>
			expect(api.last("POST", /messages$/)?.body).toEqual({ body: "Tem!" }),
		);
		expect(toast.success).toHaveBeenCalledWith(
			"Mensagem adicionada à conversa.",
		);
	});

	it("asks for an approved template once the 24h window is closed", async () => {
		const api = setup({
			status: CONNECTED,
			messages: [inbound(hoursAgo(30))],
		});
		expect(
			await screen.findByText(/Passaram mais de 24 horas/),
		).toBeInTheDocument();
		expect(
			screen.queryByLabelText("Digite uma mensagem..."),
		).not.toBeInTheDocument();
		const user = userEvent.setup();
		await user.click(
			screen.getByRole("combobox", { name: "Escolha um modelo" }),
		);
		expect(
			screen.queryByRole("option", { name: "ainda_em_analise" }),
		).not.toBeInTheDocument();
		await user.click(
			await screen.findByRole("option", { name: "quinta_da_carne" }),
		);
		await user.click(screen.getByRole("button", { name: "Enviar modelo" }));
		await waitFor(() =>
			expect(api.last("POST", /messages$/)?.body).toEqual({
				templateId: APPROVED.id,
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem adicionada à conversa.",
			),
		);
	});

	it("points to the templates when none is approved", async () => {
		setup({
			status: CONNECTED,
			templates: [PENDING],
			messages: [inbound(hoursAgo(48))],
		});
		expect(
			await screen.findByText(/Nenhum modelo aprovado ainda/),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Gerenciar modelos" }),
		).toHaveAttribute("href", "/settings?tab=integrations");
	});

	it("without any conversation yet, a connected number also needs a template", async () => {
		setup({ status: CONNECTED, messages: [] });
		expect(
			await screen.findByText(/Passaram mais de 24 horas/),
		).toBeInTheDocument();
	});

	it("switches to templates when the API says `outside_window`", async () => {
		setup({
			status: CONNECTED,
			messages: [inbound(hoursAgo(1))],
			routes: {
				"POST /v1/conversations/c1/messages": () =>
					problem(409, "outside_window", {
						title:
							"Passaram mais de 24 horas desde a última mensagem do cliente.",
					}),
			},
		});
		const user = userEvent.setup();
		await user.type(
			await screen.findByLabelText("Digite uma mensagem..."),
			"Oi",
		);
		await user.click(screen.getByRole("button", { name: "Enviar mensagem" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		expect(
			await screen.findByText(/Passaram mais de 24 horas/),
		).toBeInTheDocument();
	});

	it("toasts a failed template send", async () => {
		setup({
			status: CONNECTED,
			messages: [inbound(hoursAgo(30))],
			routes: {
				"POST /v1/conversations/c1/messages": () =>
					problem(502, "whatsapp_unavailable"),
			},
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("combobox", { name: "Escolha um modelo" }),
		);
		await user.click(
			await screen.findByRole("option", { name: "quinta_da_carne" }),
		);
		await user.click(screen.getByRole("button", { name: "Enviar modelo" }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("has no composer without permission to send", async () => {
		setup({
			status: CONNECTED,
			canSend: false,
			messages: [inbound(hoursAgo(1))],
		});
		expect(await screen.findByText("Oi, tem picanha?")).toBeInTheDocument();
		expect(
			screen.queryByLabelText("Digite uma mensagem..."),
		).not.toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});
});
