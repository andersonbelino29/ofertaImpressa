import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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
import { CampaignDetailPage } from "./campaign-detail-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const path = `/v1/message-campaigns/${CAMPAIGN_ID}`;

function setup(
	options: {
		me?: object;
		item?: ReturnType<typeof campaign>;
		searchParams?: string;
	} = {},
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(options.me ?? MESSAGING_ME.owner),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contact-lists": () => list(LISTS),
		[`GET ${path}`]: () => ok(options.item ?? campaign()),
	});
	const urls: string[] = [];
	renderWithProviders(<CampaignDetailPage id={CAMPAIGN_ID} />, {
		searchParams: options.searchParams,
		onUrlUpdate: (event) => urls.push(event.queryString),
	});
	return { api, urls };
}

describe("CampaignDetailPage", () => {
	it("shows a draft with its timeline, preview and actions", async () => {
		setup();
		expect(
			await screen.findByRole("heading", { name: "Quinta da Carne" }),
		).toBeInTheDocument();
		expect(screen.getByText("Rascunho")).toBeInTheDocument();
		expect(await screen.findByText("Centro")).toBeInTheDocument();
		expect(screen.getByText("Todos os contatos")).toBeInTheDocument();
		expect(screen.getByText("Rascunho criado")).toBeInTheDocument();
		expect(
			screen.getByText("Aguardando agendamento ou envio"),
		).toBeInTheDocument();
		expect(screen.getByText("Envio pendente")).toBeInTheDocument();
		expect(
			screen.getByText("Olá [NOME]! *Quinta da Carne* no [LOJA]."),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Campanhas: status interno; não comprova entrega por WhatsApp, cliques ou receita.",
			),
		).toBeInTheDocument();
		for (const name of ["Editar", "Agendar", "Enviar agora", "Excluir"])
			expect(screen.getByRole("button", { name })).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Cancelar agendamento" }),
		).not.toBeInTheDocument();
	});

	it("shows a sent campaign without writes", async () => {
		setup({
			item: campaign({
				status: "sent",
				listId: LIST_A,
				aiGenerated: true,
				scheduledAt: "2026-11-10T18:00:00.000Z",
				sentAt: "2026-11-10T18:00:30.000Z",
				recipientsCount: 42,
			}),
		});
		expect(await screen.findByText("42 contato(s)")).toBeInTheDocument();
		expect(screen.getByText("Enviada para 42 contato(s)")).toBeInTheDocument();
		expect(
			screen.getByText("Agendada para 10/11/2026 15:00"),
		).toBeInTheDocument();
		expect(await screen.findByText("Clientes VIP")).toBeInTheDocument();
		expect(screen.getByText("Sim")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Editar" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Enviar agora" }),
		).not.toBeInTheDocument();
	});

	it("shows a scheduled campaign with cancel and reschedule", async () => {
		const { api } = setup({
			item: campaign({
				status: "scheduled",
				scheduledAt: "2099-01-01T13:00:00.000Z",
				storeId: null,
			}),
		});
		api.on(`POST ${path}/cancel`, () => ok(campaign({ status: "canceled" })));
		expect(
			await screen.findByRole("button", { name: "Reagendar" }),
		).toBeInTheDocument();
		expect(screen.getByText("Todas")).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Cancelar agendamento" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Cancelar agendamento",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Agendamento cancelado."),
		);
	});

	it("sends from the detail after confirming", async () => {
		const { api } = setup();
		api.on(`POST ${path}/send`, () =>
			ok(campaign({ status: "sent", recipientsCount: 2 })),
		);
		await userEvent.click(
			await screen.findByRole("button", { name: "Enviar agora" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Enviar",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem enviada no simulador para 2 contato(s).",
			),
		);
	});

	it("deletes and goes back to the list", async () => {
		const { api } = setup();
		api.on(`DELETE ${path}`, () => new Response(null, { status: 204 }));
		await userEvent.click(
			await screen.findByRole("button", { name: "Excluir" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Excluir",
			}),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/message-campaigns"),
		);
	});

	it("edits in place and saves the draft", async () => {
		const { api, urls } = setup();
		api.on(`PATCH ${path}`, (request) => ok(campaign(request.body as object)));
		await userEvent.click(
			await screen.findByRole("button", { name: "Editar" }),
		);
		await waitFor(() => expect(urls.at(-1)).toContain("edit=true"));
		expect(
			await screen.findByRole("heading", { name: "Editar campanha" }),
		).toBeInTheDocument();
		const name = screen.getByPlaceholderText("Ex.: Quinta da Carne");
		expect(name).toHaveValue("Quinta da Carne");
		await userEvent.clear(name);
		await userEvent.type(name, "Quinta Especial");
		await userEvent.click(
			screen.getByRole("button", { name: "Salvar rascunho" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Rascunho salvo."),
		);
		expect(api.last("PATCH", /message-campaigns/)?.body).toMatchObject({
			name: "Quinta Especial",
		});
		await waitFor(() => expect(urls.at(-1)).not.toContain("edit"));
	});

	it("hides the writes for a member, even with ?edit=1", async () => {
		setup({ me: MESSAGING_ME.member, searchParams: "?edit=true" });
		expect(
			await screen.findByRole("heading", { name: "Quinta da Carne" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Editar" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Excluir" }),
		).not.toBeInTheDocument();
	});

	it("says when the campaign does not exist", async () => {
		mockFetch({
			"GET /v1/me": () => ok(MESSAGING_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/contact-lists": () => list(LISTS),
			[`GET ${path}`]: () => problem(404, "not_found"),
		});
		renderWithProviders(<CampaignDetailPage id={CAMPAIGN_ID} />);
		expect(
			await screen.findByText("Campanha não encontrada."),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Voltar para campanhas" }),
		).toHaveAttribute("href", "/message-campaigns");
	});

	it("shows a retryable error", async () => {
		mockFetch({
			"GET /v1/me": () => ok(MESSAGING_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/contact-lists": () => list(LISTS),
			[`GET ${path}`]: () => problem(500, "internal"),
		});
		renderWithProviders(<CampaignDetailPage id={CAMPAIGN_ID} />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});

	it("is forbidden without messaging:read", async () => {
		setup({ me: MESSAGING_ME.none });
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
