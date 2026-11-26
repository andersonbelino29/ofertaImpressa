import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import {
	CRM_ME,
	contactFixture,
	listFixture,
	STORES,
} from "../../contacts/testing";
import { ContactListsPage } from "./contact-lists-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const ACOUGUE = listFixture();
const VIP = listFixture({
	id: "0190a000-0000-7000-8000-0000000000l2",
	name: "VIP",
	description: null,
	memberCount: 0,
});
const CARLOS = contactFixture();
const MARIA = contactFixture({
	id: "0190a000-0000-7000-8000-0000000000c2",
	name: "Maria Oliveira",
	whatsapp: "48999123456",
});

function api(me: object = CRM_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contact-lists": (req) =>
			req.url.searchParams.get("cursor")
				? list([VIP])
				: list([ACOUGUE, VIP], "n2"),
		"GET /v1/contact-lists/summary": () => ok({ total: 2 }),
		"GET /v1/contacts": (req) =>
			req.url.searchParams.get("search") === "zzz"
				? list([])
				: list([CARLOS, MARIA]),
	});
}

describe("ContactListsPage", () => {
	it("shows the lists with member counts and the cards", async () => {
		api();
		renderWithProviders(<ContactListsPage />);
		expect(
			screen.getByRole("heading", { name: "Listas de envio" }),
		).toBeInTheDocument();
		const row = (await screen.findByText("Clientes do açougue")).closest(
			"tr",
		) as HTMLElement;
		expect(within(row).getByText("2 contatos")).toBeInTheDocument();
		expect(within(row).getByText("Promoções de carne")).toBeInTheDocument();
		expect(screen.getByText("Sem descrição")).toBeInTheDocument();
		expect(await screen.findByText("Listas ativas")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /Clientes do açougue/ }),
		).toHaveAttribute("href", `/contact-lists/${ACOUGUE.id}`);
	});

	it("searches, sorts and paginates", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<ContactListsPage />);
		await screen.findByText("Clientes do açougue");
		await user.type(screen.getByPlaceholderText("Buscar lista..."), "vip");
		await waitFor(() =>
			expect(
				mock.last("GET", /contact-lists$/)?.url.searchParams.get("search"),
			).toBe("vip"),
		);
		await user.click(screen.getByRole("button", { name: /Criada em/ }));
		await waitFor(() =>
			expect(
				mock.last("GET", /contact-lists$/)?.url.searchParams.get("sort"),
			).toBe("createdAt:asc"),
		);
		await user.click(screen.getByRole("button", { name: "Próxima página" }));
		await waitFor(() =>
			expect(
				mock.last("GET", /contact-lists$/)?.url.searchParams.get("cursor"),
			).toBe("n2"),
		);
	});

	it("creates a list with selected contacts and opens it", async () => {
		const mock = api();
		mock.on("POST /v1/contact-lists", () =>
			ok(listFixture({ id: "new-list", name: "Aniversariantes" })),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactListsPage />);
		await screen.findByText("Clientes do açougue");
		await user.click(screen.getByRole("button", { name: /Nova lista/ }));
		const dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Criar lista" }),
		);
		expect(
			await within(dialog).findByText("Informe o nome da lista."),
		).toBeInTheDocument();
		await user.type(
			within(dialog).getByLabelText("Nome da lista"),
			"Aniversariantes",
		);
		await within(dialog).findByText("Maria Oliveira");
		await user.click(
			within(dialog).getByRole("button", {
				name: "Selecionar todos os resultados",
			}),
		);
		expect(within(dialog).getByText("2 selecionados")).toBeInTheDocument();
		await user.click(within(dialog).getByLabelText(/Carlos Santos/));
		expect(within(dialog).getByText("1 selecionados")).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Criar lista" }),
		);
		await waitFor(() =>
			expect(mock.last("POST", /contact-lists$/)?.body).toEqual({
				name: "Aniversariantes",
				description: null,
				contactIds: [MARIA.id],
			}),
		);
		expect(toast.success).toHaveBeenCalledWith("Lista criada com sucesso.");
		expect(routerSpy.push).toHaveBeenCalledWith("/contact-lists/new-list");
	});

	it("shows the duplicated name on the field and the empty search", async () => {
		const mock = api();
		mock.on("POST /v1/contact-lists", () =>
			problem(409, "conflict", {
				errors: [
					{ path: "name", message: "Já existe uma lista com este nome." },
				],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactListsPage />);
		await screen.findByText("Clientes do açougue");
		await user.click(screen.getByRole("button", { name: /Nova lista/ }));
		const dialog = await screen.findByRole("dialog");
		await user.type(
			within(dialog).getByLabelText("Buscar contatos para a lista"),
			"zzz",
		);
		expect(
			await within(dialog).findByText("Nenhum contato encontrado."),
		).toBeInTheDocument();
		await user.click(
			within(dialog).getByRole("button", { name: "Limpar seleção" }),
		);
		await user.type(within(dialog).getByLabelText("Nome da lista"), "VIP");
		await user.click(
			within(dialog).getByRole("button", { name: "Criar lista" }),
		);
		expect(
			await within(dialog).findByText("Já existe uma lista com este nome."),
		).toBeInTheDocument();
	});

	it("edits and archives from the row menu", async () => {
		const mock = api();
		mock.on("PATCH /v1/contact-lists/.+", () =>
			ok({ ...ACOUGUE, name: "Carnes" }),
		);
		mock.on(
			"DELETE /v1/contact-lists/.+",
			() => new Response(null, { status: 204 }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactListsPage />);
		const row = (await screen.findByText("Clientes do açougue")).closest(
			"tr",
		) as HTMLElement;
		await user.click(within(row).getByRole("button", { name: "Ações" }));
		await user.click(await screen.findByRole("menuitem", { name: "Editar" }));
		const dialog = await screen.findByRole("dialog");
		const name = within(dialog).getByLabelText("Nome da lista");
		await user.clear(name);
		await user.type(name, "Carnes");
		await user.click(within(dialog).getByRole("button", { name: "Salvar" }));
		await waitFor(() =>
			expect(mock.last("PATCH", /contact-lists/)?.body).toEqual({
				name: "Carnes",
				description: "Promoções de carne",
			}),
		);
		await user.click(within(row).getByRole("button", { name: "Ações" }));
		await user.click(
			await screen.findByRole("menuitem", { name: "Excluir lista" }),
		);
		expect(await screen.findByText("Excluir esta lista?")).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Excluir lista" }));
		await waitFor(() =>
			expect(mock.last("DELETE", /contact-lists/)?.url.pathname).toBe(
				`/v1/contact-lists/${ACOUGUE.id}`,
			),
		);
	});

	it("shows empty, error and forbidden states", async () => {
		const mock = api();
		mock.on("GET /v1/contact-lists", () => list([]));
		const first = renderWithProviders(<ContactListsPage />);
		expect(await screen.findByText("Nenhuma lista criada")).toBeInTheDocument();
		first.unmount();
		mock.on("GET /v1/contact-lists", () => problem(500, "internal"));
		const second = renderWithProviders(<ContactListsPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		second.unmount();
		api(CRM_ME.none);
		renderWithProviders(<ContactListsPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
