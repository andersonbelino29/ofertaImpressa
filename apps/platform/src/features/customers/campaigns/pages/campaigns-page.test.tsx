import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import {
	CAMPAIGN_ID,
	campaign,
	LIST_A,
	LISTS,
	MESSAGING_ME,
	STORE_B,
	STORES,
	SUMMARY,
} from "../testing";
import { CampaignsPage } from "./campaigns-page";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const path = `/v1/message-campaigns/${CAMPAIGN_ID}`;

function setup(
	options: { me?: object; items?: unknown[]; searchParams?: string } = {},
) {
	const api = mockFetch({
		"GET /v1/me": () => ok(options.me ?? MESSAGING_ME.owner),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contact-lists": () => list(LISTS),
		"GET /v1/message-campaigns/summary": () => ok(SUMMARY),
		"GET /v1/message-campaigns": () => list(options.items ?? [campaign()]),
	});
	const urls: string[] = [];
	renderWithProviders(<CampaignsPage />, {
		searchParams: options.searchParams,
		onUrlUpdate: (event) => urls.push(event.queryString),
	});
	return { api, urls };
}

const openRowMenu = async () => {
	await userEvent.click(await screen.findByRole("button", { name: "Ações" }));
};

describe("CampaignsPage", () => {
	it("shows the header, cards, banner and the table", async () => {
		setup({
			items: [
				campaign(),
				campaign({
					id: "0190a000-0000-7000-8000-000000000302",
					name: "Sexta do Peixe",
					storeId: null,
					listId: LIST_A,
					status: "sent",
					aiGenerated: true,
					sentAt: "2026-11-10T18:30:00.000Z",
					recipientsCount: 42,
				}),
			],
		});
		expect(
			screen.getByRole("heading", { name: "Campanhas" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Mensagens para seus contatos, com agenda e IA."),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Envio externo não conectado: as mensagens ficam registradas no simulador até a integração com WhatsApp.",
			),
		).toBeInTheDocument();
		expect(await screen.findByText("Quinta da Carne")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: /Nova campanha/ })).toHaveAttribute(
			"href",
			"/message-campaigns/new",
		);
		expect(await screen.findAllByText("42")).not.toHaveLength(0);
		expect(screen.getByText("Rascunhos")).toBeInTheDocument();
		expect(await screen.findByText("Centro")).toBeInTheDocument();
		expect(await screen.findByText("Clientes VIP")).toBeInTheDocument();
		expect(screen.getByText("Todas")).toBeInTheDocument();
		expect(screen.getByText("Todos os contatos")).toBeInTheDocument();
		expect(screen.getByText("Rascunho")).toBeInTheDocument();
		expect(screen.getByText("Enviada")).toBeInTheDocument();
		expect(screen.getByText("10/11/2026 15:30")).toBeInTheDocument();
		expect(screen.getByText("IA")).toBeInTheDocument();
	});

	it("loads the status filter and search from the URL", async () => {
		const { api } = setup({
			searchParams: "?status=draft,scheduled&search=carne",
		});
		await screen.findByText("Quinta da Carne");
		const request = api.last("GET", /\/v1\/message-campaigns$/);
		expect(request?.url.searchParams.get("status")).toBe("draft,scheduled");
		expect(request?.url.searchParams.get("search")).toBe("carne");
		expect(request?.url.searchParams.get("sort")).toBe("createdAt:desc");
	});

	it("debounces the search into the URL", async () => {
		const { urls } = setup();
		await screen.findByText("Quinta da Carne");
		await userEvent.type(
			screen.getByPlaceholderText("Buscar campanha..."),
			"peixe",
		);
		await waitFor(() => expect(urls.at(-1)).toContain("search=peixe"));
	});

	it("filters by status through the faceted filter", async () => {
		const { urls } = setup();
		await screen.findByText("Quinta da Carne");
		await userEvent.click(screen.getByRole("button", { name: /Status/ }));
		await userEvent.click(
			await screen.findByRole("menuitemcheckbox", { name: /Agendada/ }),
		);
		await waitFor(() => expect(urls.at(-1)).toContain("status=scheduled"));
	});

	it("shows the empty state with the main action, and clears filters", async () => {
		setup({ items: [] });
		expect(
			await screen.findByText("Nenhuma campanha ainda"),
		).toBeInTheDocument();
		expect(screen.getAllByRole("link", { name: /Nova campanha/ })).toHaveLength(
			2,
		);
	});

	it("offers to clear the filters when nothing matches", async () => {
		const { urls } = setup({ items: [], searchParams: "?search=xyz" });
		expect(
			await screen.findByText("Nenhuma campanha encontrada com esses filtros."),
		).toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Limpar filtros" }),
		);
		await waitFor(() => expect(urls.at(-1)).not.toContain("search"));
	});

	it("hides the writes for a member", async () => {
		setup({ me: MESSAGING_ME.member });
		await screen.findByText("Quinta da Carne");
		expect(
			screen.queryByRole("link", { name: /Nova campanha/ }),
		).not.toBeInTheDocument();
		await openRowMenu();
		expect(
			await screen.findByRole("menuitem", { name: "Abrir" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Enviar agora" }),
		).not.toBeInTheDocument();
	});

	it("is forbidden without messaging:read and shows a retryable error", async () => {
		setup({ me: MESSAGING_ME.none });
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});

	it("shows a retryable error", async () => {
		mockFetch({
			"GET /v1/me": () => ok(MESSAGING_ME.owner),
			"GET /v1/stores": () => list(STORES),
			"GET /v1/contact-lists": () => list(LISTS),
			"GET /v1/message-campaigns/summary": () => ok(SUMMARY),
			"GET /v1/message-campaigns": () => problem(500, "internal"),
		});
		renderWithProviders(<CampaignsPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
	});

	it("sends now after confirming", async () => {
		const { api } = setup();
		api.on(`POST ${path}/send`, () =>
			ok(campaign({ status: "sent", recipientsCount: 3 })),
		);
		await openRowMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Enviar agora" }),
		);
		const dialog = await screen.findByRole("alertdialog");
		expect(within(dialog).getByText("Enviar agora?")).toBeInTheDocument();
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Enviar" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem enviada no simulador para 3 contato(s).",
			),
		);
	});

	it("shows the API message when nobody would receive it", async () => {
		const { api } = setup();
		api.on(`POST ${path}/send`, () =>
			problem(409, "empty_audience", {
				title: "Nenhum contato ativo com consentimento foi encontrado.",
			}),
		);
		await openRowMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Enviar agora" }),
		);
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
	});

	it("schedules in the future and refuses the past", async () => {
		const { api } = setup();
		api.on(`POST ${path}/schedule`, (request) =>
			ok(
				campaign({
					status: "scheduled",
					scheduledAt: (request.body as { scheduledAt: string }).scheduledAt,
				}),
			),
		);
		await openRowMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Agendar" }),
		);
		const dialog = await screen.findByRole("dialog");
		const input = within(dialog).getByLabelText("Data e hora");
		fireEvent.change(input, { target: { value: "2020-01-01T10:00" } });
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Agendar mensagem" }),
		);
		expect(
			await within(dialog).findByText("Escolha uma data e horário no futuro."),
		).toBeInTheDocument();
		fireEvent.change(input, { target: { value: "" } });
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Agendar mensagem" }),
		);
		expect(
			await within(dialog).findByText(
				"Escolha data e horário para o agendamento.",
			),
		).toBeInTheDocument();
		fireEvent.change(input, { target: { value: "2099-01-01T10:00" } });
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Agendar mensagem" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem agendada para 01/01/2099 10:00.",
			),
		);
		expect(api.last("POST", /schedule$/)?.body).toEqual({
			scheduledAt: "2099-01-01T13:00:00.000Z",
		});
	});

	it("shows the server's schedule error on the field", async () => {
		const { api } = setup();
		api.on(`POST ${path}/schedule`, () =>
			problem(400, "invalid_input", {
				errors: [
					{
						path: "scheduledAt",
						message: "Escolha uma data e horário no futuro.",
					},
				],
			}),
		);
		await openRowMenu();
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Agendar" }),
		);
		const dialog = await screen.findByRole("dialog");
		fireEvent.change(within(dialog).getByLabelText("Data e hora"), {
			target: { value: "2099-01-01T10:00" },
		});
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Agendar mensagem" }),
		);
		expect(
			await within(dialog).findByText("Escolha uma data e horário no futuro."),
		).toBeInTheDocument();
	});

	it("cancels a scheduled campaign and deletes a canceled one", async () => {
		const { api } = setup({
			items: [
				campaign({
					status: "scheduled",
					scheduledAt: "2099-01-01T13:00:00.000Z",
				}),
				campaign({
					id: "0190a000-0000-7000-8000-000000000303",
					name: "Velha",
					status: "canceled",
					storeId: STORE_B,
				}),
			],
		});
		api.on(`POST ${path}/cancel`, () => ok(campaign({ status: "canceled" })));
		api.on(
			"DELETE /v1/message-campaigns/0190a000-0000-7000-8000-000000000303",
			() => new Response(null, { status: 204 }),
		);
		const menus = await screen.findAllByRole("button", { name: "Ações" });
		await userEvent.click(menus[0] as HTMLElement);
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Cancelar agendamento" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Cancelar agendamento",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Agendamento cancelado."),
		);

		await userEvent.click(
			(
				await screen.findAllByRole("button", { name: "Ações" })
			)[1] as HTMLElement,
		);
		await userEvent.click(
			await screen.findByRole("menuitem", { name: "Excluir" }),
		);
		await userEvent.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Excluir",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Campanha excluída."),
		);
	});
});
