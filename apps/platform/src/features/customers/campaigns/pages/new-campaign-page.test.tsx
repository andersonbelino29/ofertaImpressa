import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CONNECTED, whatsappTemplate } from "@/features/shell/whatsapp/testing";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import {
	CAMPAIGN_ID,
	campaign,
	LIST_A,
	LISTS,
	MESSAGING_ME,
	STORES,
} from "../testing";
import { NewCampaignPage } from "./new-campaign-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const path = `/v1/message-campaigns/${CAMPAIGN_ID}`;

function setup(me: object = MESSAGING_ME.owner, whatsapp?: object) {
	const api = mockFetch({
		...(whatsapp
			? {
					"GET /v1/whatsapp": () => ok(whatsapp),
					"GET /v1/whatsapp/templates": () =>
						ok([
							whatsappTemplate(),
							whatsappTemplate({
								id: "0190a000-0000-7000-8000-0000000000t2",
								name: "ainda_em_analise",
								status: "pending",
							}),
						]),
				}
			: {}),
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contact-lists": () => list(LISTS),
		"POST /v1/message-campaigns": (request) =>
			ok(campaign(request.body as Partial<ReturnType<typeof campaign>>)),
		[`PATCH ${path}`]: (request) => ok(campaign(request.body as object)),
	});
	renderWithProviders(<NewCampaignPage />);
	return api;
}

const fill = async (name: string, body: string) => {
	await userEvent.type(
		await screen.findByPlaceholderText("Ex.: Quinta da Carne"),
		name,
	);
	const message = screen.getByRole("textbox", { name: /^Mensagem/ });
	fireEvent.change(message, { target: { value: body } });
	fireEvent.blur(message);
};

describe("NewCampaignPage", () => {
	it("shows the form with the AI box and the preview", async () => {
		setup();
		expect(
			await screen.findByRole("heading", { name: "Nova campanha" }),
		).toBeInTheDocument();
		expect(
			screen.getByPlaceholderText("Ex.: Quinta da Carne"),
		).toBeInTheDocument();
		expect(screen.getByText("Fazer campanha com IA")).toBeInTheDocument();
		expect(
			screen.getByText("Informe a campanha, data e produtos."),
		).toBeInTheDocument();
		expect(
			screen.getByText("Data e hora para agendar (opcional)"),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Gerar copy com IA" }),
		).toBeDisabled();
		expect(
			screen.getByText("A mensagem aparece aqui enquanto você escreve."),
		).toBeInTheDocument();
		for (const name of [
			"Cancelar",
			"Salvar rascunho",
			"Agendar mensagem",
			"Enviar",
		])
			expect(screen.getByRole("button", { name })).toBeInTheDocument();
	});

	it("validates after blur and on submit", async () => {
		setup();
		const name = await screen.findByPlaceholderText("Ex.: Quinta da Carne");
		await userEvent.click(name);
		await userEvent.tab();
		expect(
			await screen.findByText("Informe nome e mensagem da campanha."),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		expect(
			await screen.findAllByText("Informe nome e mensagem da campanha."),
		).toHaveLength(2);
	});

	it("previews the message with *bold* and example values, and counts characters", async () => {
		setup();
		await fill("Quinta", "Olá [NOME]! *Picanha*");
		const preview = screen.getByRole("region", { name: "Prévia no WhatsApp" });
		expect(within(preview).getByText("Picanha")).toHaveClass("font-semibold");
		expect(within(preview).getByText(/Olá Maria!/)).toBeInTheDocument();
		expect(screen.getByText("21/4096")).toBeInTheDocument();
	});

	it("fills the message with AI copy and marks it as AI", async () => {
		const api = setup();
		api.on("POST /v1/message-campaigns/copy", () =>
			ok({ body: "*Quinta da Carne* 🥩 Venha!" }),
		);
		api.on(`POST ${path}/send`, () =>
			ok(campaign({ status: "sent", recipientsCount: 5 })),
		);
		await userEvent.type(
			await screen.findByLabelText("Contexto da campanha"),
			"picanha",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Gerar copy com IA" }),
		);
		await waitFor(() =>
			expect(screen.getByRole("textbox", { name: /^Mensagem/ })).toHaveValue(
				"*Quinta da Carne* 🥩 Venha!",
			),
		);
		expect(api.last("POST", /copy$/)?.body).toEqual({ context: "picanha" });
		await userEvent.type(
			screen.getByPlaceholderText("Ex.: Quinta da Carne"),
			"Quinta",
		);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Enviar",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem enviada no simulador para 5 contato(s).",
			),
		);
		expect(api.last("POST", /message-campaigns$/)?.body).toEqual({
			name: "Quinta",
			storeId: null,
			listId: null,
			body: "*Quinta da Carne* 🥩 Venha!",
			templateId: null,
			aiGenerated: true,
		});
		expect(routerSpy.push).toHaveBeenCalledWith(
			`/message-campaigns/${CAMPAIGN_ID}`,
		);
	});

	it("shows AI errors in the box (API text, or the fallback)", async () => {
		const api = setup();
		api.on("POST /v1/message-campaigns/copy", () =>
			problem(429, "ai_rate_limited", {
				title: "A IA atingiu o limite de uso. Aguarde e tente novamente.",
			}),
		);
		await userEvent.type(
			await screen.findByLabelText("Contexto da campanha"),
			"x",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Gerar copy com IA" }),
		);
		expect(
			await screen.findByText(
				"A IA atingiu o limite de uso. Aguarde e tente novamente.",
			),
		).toBeInTheDocument();
		api.on("POST /v1/message-campaigns/copy", () => problem(500, "internal"));
		await userEvent.click(
			screen.getByRole("button", { name: "Gerar copy com IA" }),
		);
		expect(
			await screen.findByText(
				"Não foi possível gerar a campanha. Verifique a conexão e tente novamente.",
			),
		).toBeInTheDocument();
	});

	it("requires a date to schedule, then schedules", async () => {
		const api = setup();
		api.on(`POST ${path}/schedule`, (request) =>
			ok(
				campaign({
					status: "scheduled",
					scheduledAt: (request.body as { scheduledAt: string }).scheduledAt,
				}),
			),
		);
		await fill("Quinta", "Oi");
		await userEvent.click(
			screen.getByRole("button", { name: "Agendar mensagem" }),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Erro: escolha data e horário para o agendamento.",
			),
		);
		expect(
			screen.getByText("Escolha data e horário para o agendamento."),
		).toBeInTheDocument();
		const when = screen.getByLabelText("Data e hora para agendar (opcional)");
		fireEvent.change(when, { target: { value: "2020-01-01T10:00" } });
		await userEvent.click(
			screen.getByRole("button", { name: "Agendar mensagem" }),
		);
		expect(
			await screen.findByText("Escolha uma data e horário no futuro."),
		).toBeInTheDocument();
		fireEvent.change(when, { target: { value: "2099-01-01T10:00" } });
		await userEvent.click(
			screen.getByRole("button", { name: "Agendar mensagem" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem agendada para 01/01/2099 10:00.",
			),
		);
		expect(routerSpy.push).toHaveBeenCalledWith(
			`/message-campaigns/${CAMPAIGN_ID}`,
		);
	});

	it("keeps the draft when sending fails and updates it on retry", async () => {
		const api = setup();
		api.on(`POST ${path}/send`, () =>
			problem(409, "empty_audience", {
				title: "Nenhum contato ativo com consentimento foi encontrado.",
			}),
		);
		await fill("Quinta", "Oi");
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Enviar",
			}),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Nenhum contato ativo com consentimento foi encontrado.",
				expect.anything(),
			),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar rascunho" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Rascunho salvo."),
		);
		expect(
			api.requests.filter(
				(r) => r.method === "POST" && /campaigns$/.test(r.url.pathname),
			),
		).toHaveLength(1);
		expect(api.last("PATCH", /message-campaigns/)).toBeDefined();
	});

	it("shows a server field error on the field", async () => {
		const api = setup();
		api.on("POST /v1/message-campaigns", () =>
			problem(400, "invalid_input", {
				errors: [{ path: "storeId", message: "Loja não encontrada." }],
			}),
		);
		await fill("Quinta", "Oi");
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar rascunho" }),
		);
		expect(await screen.findByText("Loja não encontrada.")).toBeInTheDocument();
	});

	it("picks a list", async () => {
		const api = setup();
		await fill("Quinta", "Oi");
		await userEvent.click(screen.getByRole("combobox", { name: "Lista" }));
		await userEvent.click(
			await screen.findByRole("option", { name: "Clientes VIP (12)" }),
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar rascunho" }),
		);
		await waitFor(() =>
			expect(api.last("POST", /message-campaigns$/)?.body).toMatchObject({
				listId: LIST_A,
			}),
		);
	});

	it("cancels straight away when clean, asks first when dirty", async () => {
		setup();
		await userEvent.click(
			await screen.findByRole("button", { name: "Cancelar" }),
		);
		expect(routerSpy.push).toHaveBeenCalledWith("/message-campaigns");
		routerSpy.push.mockClear();
		await userEvent.type(
			screen.getByPlaceholderText("Ex.: Quinta da Carne"),
			"x",
		);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Descartar",
			}),
		);
		expect(routerSpy.push).toHaveBeenCalledWith("/message-campaigns");
	});

	it("is forbidden without messaging:send", async () => {
		setup(MESSAGING_ME.member);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("has no template choice while WhatsApp is not connected", async () => {
		setup();
		await screen.findByPlaceholderText("Ex.: Quinta da Carne");
		expect(screen.queryByText("Modelo do WhatsApp")).not.toBeInTheDocument();
		expect(
			screen.getByText(/ficam registradas no simulador/),
		).toBeInTheDocument();
	});

	it("connected: says it sends through the number and offers approved templates only", async () => {
		const api = setup(MESSAGING_ME.owner, CONNECTED);
		await fill("Quinta", "Olá!");
		expect(
			await screen.findByText(/Enviado pelo WhatsApp conectado/),
		).toBeInTheDocument();
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("combobox", { name: /Modelo do WhatsApp/ }),
		);
		expect(
			screen.queryByRole("option", { name: "ainda_em_analise" }),
		).not.toBeInTheDocument();
		await user.click(
			await screen.findByRole("option", { name: "quinta_da_carne" }),
		);
		await user.click(screen.getByRole("button", { name: "Salvar rascunho" }));
		await waitFor(() =>
			expect(api.last("POST", /message-campaigns$/)?.body).toMatchObject({
				templateId: whatsappTemplate().id,
			}),
		);
	});
});
