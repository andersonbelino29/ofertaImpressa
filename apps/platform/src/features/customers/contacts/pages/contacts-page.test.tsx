import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import {
	CRM_ME,
	contactFixture,
	messageFixture,
	STORE_ID,
	STORES,
	summaryFixture,
} from "../testing";
import { ContactsPage } from "./contacts-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const CARLOS = contactFixture();
const MARIA = contactFixture({
	id: "0190a000-0000-7000-8000-0000000000c2",
	name: "Maria Oliveira",
	whatsapp: "48999123456",
	source: "import",
	status: "inactive",
	isNew: false,
	tags: ["VIP", "Açougue", "Bebidas"],
});

function api(me: object = CRM_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contacts": (req) =>
			req.url.searchParams.get("cursor")
				? list([MARIA])
				: list([CARLOS, MARIA], "next-1"),
		"GET /v1/contacts/summary": () => ok(summaryFixture()),
		"GET /v1/contact-lists/summary": () => ok({ total: 4 }),
		"GET /v1/analytics/engagement-today": () => problem(404, "not_found"),
		"GET /v1/conversations/.+/messages": () =>
			ok([
				messageFixture(),
				messageFixture({
					id: "m2",
					direction: "inbound",
					body: "Obrigado!",
					status: "received",
				}),
			]),
	});
}

async function row(name: string) {
	return (await screen.findByText(name)).closest("tr") as HTMLElement;
}

describe("ContactsPage", () => {
	it("shows the header actions, cards, tabs with counts and the rows", async () => {
		api();
		renderWithProviders(<ContactsPage />);
		expect(
			screen.getByRole("heading", { name: "Contatos" }),
		).toBeInTheDocument();
		const carlos = await row("Carlos Santos");
		expect(within(carlos).getByText("(48) 99776-1122")).toBeInTheDocument();
		expect(within(carlos).getByText("Totem")).toBeInTheDocument();
		expect(within(carlos).getByText("Novo")).toBeInTheDocument();
		expect(within(carlos).getByText("Ativo")).toBeInTheDocument();
		const maria = await row("Maria Oliveira");
		expect(within(maria).getByText("Importação")).toBeInTheDocument();
		expect(within(maria).getByText("Inativo")).toBeInTheDocument();
		expect(within(maria).getByText("+1")).toBeInTheDocument();
		expect(
			await screen.findByRole("tab", { name: "Todos (3)" }),
		).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "Novos (2)" })).toBeInTheDocument();
		expect(
			await screen.findByRole("link", { name: /Listas \(4\)/ }),
		).toHaveAttribute("href", "/contact-lists");
		expect(screen.getByText("Total de contatos")).toBeInTheDocument();
		expect(screen.getByText("aguardando boas-vindas")).toBeInTheDocument();
		expect(screen.getAllByText("66,7% da base").length).toBeGreaterThan(0);
		// analytics unavailable: "—" on the two engagement cards
		expect(await screen.findByText("Conversão hoje")).toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getAllByText("indisponível")).toHaveLength(2),
		);
		expect(
			await screen.findByRole("link", { name: /Importar contatos/ }),
		).toHaveAttribute("href", "/contacts/import");
		expect(screen.getByRole("link", { name: /Nova campanha/ })).toHaveAttribute(
			"href",
			"/message-campaigns/new",
		);
		expect(
			screen.getByText("Selecione contatos para ações em massa."),
		).toBeInTheDocument();
	});

	it("shows the engagement of today when analytics answers", async () => {
		const mock = api();
		mock.on("GET /v1/analytics/engagement-today", () =>
			ok({
				interactions: 8,
				yes: 2,
				registered: 3,
				conversionRate: 25,
				recurrenceRate: 37.5,
			}),
		);
		renderWithProviders(<ContactsPage />);
		expect(await screen.findByText("25,0%")).toBeInTheDocument();
		expect(screen.getByText("2 SIM / 8 interações")).toBeInTheDocument();
		expect(screen.getByText("3 já cadastrados")).toBeInTheDocument();
	});

	it("filters by tab and search through the URL", async () => {
		const mock = api();
		const user = userEvent.setup();
		const onUrlUpdate = vi.fn();
		renderWithProviders(<ContactsPage />, { onUrlUpdate });
		await row("Carlos Santos");
		await user.click(screen.getByRole("tab", { name: "Novos (2)" }));
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/contacts$/)?.url.searchParams.get("tab"),
			).toBe("new"),
		);
		await user.type(screen.getByPlaceholderText("Buscar contato..."), "car");
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/contacts$/)?.url.searchParams.get("search"),
			).toBe("car"),
		);
		expect(onUrlUpdate).toHaveBeenCalled();
	});

	it("sorts by name and paginates with the cursor", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		await row("Carlos Santos");
		await user.click(screen.getByRole("button", { name: /Nome/ }));
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/contacts$/)?.url.searchParams.get("sort"),
			).toBe("name:asc"),
		);
		await user.click(screen.getByRole("button", { name: "Próxima página" }));
		await waitFor(() =>
			expect(
				mock.last("GET", /\/v1\/contacts$/)?.url.searchParams.get("cursor"),
			).toBe("next-1"),
		);
	});

	it("uses the store filter on the list and the summary", async () => {
		const mock = api();
		renderWithProviders(<ContactsPage />, {
			searchParams: `?store=${STORE_ID}`,
		});
		await row("Carlos Santos");
		expect(
			mock.last("GET", /\/v1\/contacts$/)?.url.searchParams.get("storeId"),
		).toBe(STORE_ID);
		expect(
			mock.last("GET", /contacts\/summary/)?.url.searchParams.get("storeId"),
		).toBe(STORE_ID);
	});

	it("inactivates the selected contacts in bulk", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/bulk", () =>
			ok({ action: "inactivate", affected: 2, listId: null }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		await row("Carlos Santos");
		await user.click(
			screen.getByRole("checkbox", {
				name: "Selecionar todos os contatos visíveis",
			}),
		);
		expect(screen.getByText("2 contatos selecionados")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: /AÇÕES EM MASSA/ }));
		await user.click(
			await screen.findByRole("menuitem", { name: "Inativar selecionados" }),
		);
		await waitFor(() =>
			expect(mock.last("POST", /bulk/)?.body).toEqual({
				action: "inactivate",
				contactIds: [CARLOS.id, MARIA.id],
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("2 contato(s) inativado(s)."),
		);
	});

	it("deletes the selected contacts after confirming", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/bulk", () =>
			ok({ action: "delete", affected: 1, listId: null }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await user.click(
			within(carlos).getByRole("checkbox", {
				name: "Selecionar Carlos Santos",
			}),
		);
		await user.click(screen.getByRole("button", { name: /AÇÕES EM MASSA/ }));
		await user.click(
			await screen.findByRole("menuitem", { name: "Excluir selecionados" }),
		);
		expect(
			await screen.findByText("Excluir 1 contato(s)?"),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "SIM, EXCLUIR" }));
		await waitFor(() =>
			expect(mock.last("POST", /bulk/)?.body).toEqual({
				action: "delete",
				contactIds: [CARLOS.id],
			}),
		);
	});

	it("adds the selected contacts to a new list and shows a selection error", async () => {
		const mock = api();
		mock.on("GET /v1/contact-lists", () => list([]));
		mock.on("POST /v1/contacts/bulk", () =>
			problem(400, "invalid_input", {
				errors: [
					{
						path: "contactIds",
						message:
							"Há contatos indisponíveis ou de outra empresa na seleção.",
					},
				],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await user.click(
			within(carlos).getByRole("checkbox", {
				name: "Selecionar Carlos Santos",
			}),
		);
		await user.click(screen.getByRole("button", { name: /AÇÕES EM MASSA/ }));
		await user.click(
			await screen.findByRole("menuitem", { name: "Inserir em lista" }),
		);
		const dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", { name: "INCLUIR SELECIONADOS" }),
		);
		expect(
			within(dialog).getByText(
				"Selecione uma lista existente ou informe o nome da nova lista.",
			),
		).toBeInTheDocument();
		await user.type(within(dialog).getByLabelText("Criar nova lista"), "VIP");
		await user.click(
			within(dialog).getByRole("button", { name: "INCLUIR SELECIONADOS" }),
		);
		await waitFor(() =>
			expect(mock.last("POST", /bulk/)?.body).toEqual({
				action: "add_to_list",
				contactIds: [CARLOS.id],
				newListName: "VIP",
			}),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Há contatos indisponíveis ou de outra empresa na seleção.",
			),
		);
	});

	it("opens the conversation and queues a message", async () => {
		const mock = api();
		mock.on("POST /v1/conversations/.+/messages", () => ok(messageFixture()));
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		await row("Carlos Santos");
		await user.click(
			screen.getByRole("button", { name: "Abrir conversa com Carlos Santos" }),
		);
		const panel = await screen.findByRole("region", { name: "Conversa" });
		expect(await within(panel).findByText("Olá Carlos!")).toBeInTheDocument();
		expect(within(panel).getByText("Obrigado!")).toBeInTheDocument();
		expect(within(panel).getByText("na fila")).toBeInTheDocument();
		expect(within(panel).getByText(/Mercado Centro/)).toBeInTheDocument();
		await user.type(
			within(panel).getByPlaceholderText("Digite uma mensagem..."),
			"Promoção de hoje{Enter}",
		);
		await waitFor(() =>
			expect(mock.last("POST", /conversations/)?.body).toEqual({
				body: "Promoção de hoje",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Mensagem adicionada à conversa.",
			),
		);
	});

	it("edits a contact and shows the duplicated WhatsApp on its field", async () => {
		const mock = api();
		mock.on("PATCH /v1/contacts/.+", () =>
			problem(409, "conflict", {
				errors: [
					{
						path: "whatsapp",
						message: "Este WhatsApp já está cadastrado nesta loja.",
						code: "taken",
					},
				],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await user.click(
			within(carlos).getByRole("button", { name: "Mais ações" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByText("Editar contato")).toBeInTheDocument();
		const name = within(dialog).getByLabelText("Nome");
		await user.clear(name);
		await user.type(name, "Ca");
		await user.tab();
		expect(
			await within(dialog).findByText("Informe um nome com 3 a 80 caracteres."),
		).toBeInTheDocument();
		await user.type(name, "rlos S.");
		await user.click(within(dialog).getByRole("radio", { name: "INATIVO" }));
		await user.type(within(dialog).getByLabelText("Tags"), "VIP{Enter}");
		await user.click(within(dialog).getByRole("button", { name: "Salvar" }));
		expect(
			await within(dialog).findByText(
				"Este WhatsApp já está cadastrado nesta loja.",
			),
		).toBeInTheDocument();
		expect(mock.last("PATCH", /contacts/)?.body).toEqual({
			name: "Carlos S.",
			whatsapp: "48997761122",
			status: "inactive",
			consent: true,
			tags: ["Bebidas", "VIP"],
			notes: null,
		});
	});

	it("creates a contact manually in the chosen store", async () => {
		const mock = api();
		mock.on("POST /v1/contacts", () =>
			ok(contactFixture({ name: "Ana Souza" })),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />, {
			searchParams: `?store=${STORE_ID}`,
		});
		await row("Carlos Santos");
		await user.click(screen.getByRole("button", { name: /Novo contato/ }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByLabelText("Nome"), "Ana Souza");
		await user.type(within(dialog).getByLabelText("WhatsApp"), "48999123456");
		expect(within(dialog).getByLabelText("WhatsApp")).toHaveValue(
			"(48) 99912-3456",
		);
		await user.click(within(dialog).getByRole("button", { name: "Salvar" }));
		await waitFor(() =>
			expect(mock.last("POST", /\/v1\/contacts$/)?.body).toMatchObject({
				storeId: STORE_ID,
				name: "Ana Souza",
				whatsapp: "48999123456",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Contato Ana Souza cadastrado.",
			),
		);
	});

	it("deletes one contact after the confirmation that names it", async () => {
		const mock = api();
		mock.on(
			"DELETE /v1/contacts/.+",
			() => new Response(null, { status: 204 }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await user.click(
			within(carlos).getByRole("button", { name: "Mais ações" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Excluir" }));
		expect(
			await screen.findByText("Tem certeza que deseja excluir Carlos Santos?"),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "SIM, EXCLUIR" }));
		await waitFor(() =>
			expect(mock.last("DELETE", /contacts/)?.url.pathname).toBe(
				`/v1/contacts/${CARLOS.id}`,
			),
		);
	});

	it("inactivates one contact from the row menu", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/.+/status", () =>
			ok(contactFixture({ status: "inactive" })),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await user.click(
			within(carlos).getByRole("button", { name: "Mais ações" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Inativar" }));
		await waitFor(() =>
			expect(mock.last("POST", /status/)?.body).toEqual({ status: "inactive" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Contato Carlos Santos agora está inativo.",
			),
		);
	});

	it("exports the CSV with the filters", async () => {
		const mock = api();
		mock.on("GET /v1/contacts/export.csv", () => new Response("nome"));
		URL.createObjectURL = vi.fn(() => "blob:x");
		URL.revokeObjectURL = vi.fn();
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />, { searchParams: "?tab=inactive" });
		await row("Carlos Santos");
		await user.click(screen.getByRole("button", { name: /Exportar CSV/ }));
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Exportação concluída."),
		);
		expect(mock.last("GET", /export/)?.url.searchParams.get("tab")).toBe(
			"inactive",
		);
	});

	it("hides delete and campaign actions from a member", async () => {
		api(CRM_ME.member);
		const user = userEvent.setup();
		renderWithProviders(<ContactsPage />);
		const carlos = await row("Carlos Santos");
		await waitFor(() =>
			expect(
				screen.getByRole("link", { name: /Importar contatos/ }),
			).toBeInTheDocument(),
		);
		expect(
			screen.queryByRole("link", { name: /Nova campanha/ }),
		).not.toBeInTheDocument();
		await user.click(
			within(carlos).getByRole("button", { name: "Mais ações" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Editar" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("menuitem", { name: "Excluir" }),
		).not.toBeInTheDocument();
	});

	it("shows the empty state, the error state and the forbidden state", async () => {
		const mock = api();
		mock.on("GET /v1/contacts", () => list([]));
		const { unmount } = renderWithProviders(<ContactsPage />);
		expect(await screen.findByText("Nenhum contato ainda")).toBeInTheDocument();
		unmount();

		mock.on("GET /v1/contacts", () => problem(500, "internal"));
		const second = renderWithProviders(<ContactsPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		second.unmount();

		api(CRM_ME.none);
		renderWithProviders(<ContactsPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
