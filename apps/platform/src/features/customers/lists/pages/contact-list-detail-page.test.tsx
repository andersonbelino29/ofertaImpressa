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
import { ContactListDetailPage } from "./contact-list-detail-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const L = listFixture({ id: "l1" });
const CARLOS = contactFixture({ id: "c1" });
const ANA = contactFixture({
	id: "c3",
	name: "Ana Lima",
	whatsapp: "48988887777",
});

function api(me: object = CRM_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contact-lists/l1": () => ok(L),
		"GET /v1/contact-lists/l1/members": (req) =>
			req.url.searchParams.get("search") ? list([]) : list([CARLOS], "m2"),
		"GET /v1/contacts": () => list([ANA]),
	});
}

describe("ContactListDetailPage", () => {
	it("shows the list and its members, searches and paginates", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<ContactListDetailPage id="l1" />);
		expect(
			await screen.findByRole("heading", {
				name: "Clientes do açougue",
				level: 1,
			}),
		).toBeInTheDocument();
		expect(screen.getByText("Promoções de carne")).toBeInTheDocument();
		expect(
			await screen.findByRole("link", { name: "Carlos Santos" }),
		).toHaveAttribute("href", "/contacts/c1");
		await user.click(screen.getByRole("button", { name: "Próxima página" }));
		await waitFor(() =>
			expect(mock.last("GET", /members/)?.url.searchParams.get("cursor")).toBe(
				"m2",
			),
		);
		await user.type(screen.getByPlaceholderText("Buscar na lista..."), "zz");
		expect(
			await screen.findByText("Nenhum contato da lista encontrado."),
		).toBeInTheDocument();
	});

	it("adds only contacts outside the list and removes a member", async () => {
		const mock = api();
		mock.on("POST /v1/contact-lists/l1/members", () => ok({ added: 1 }));
		mock.on(
			"DELETE /v1/contact-lists/l1/members/c1",
			() => new Response(null, { status: 204 }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactListDetailPage id="l1" />);
		await screen.findByRole("link", { name: "Carlos Santos" });
		await user.click(
			screen.getAllByRole("button", {
				name: /Adicionar contatos/,
			})[0] as HTMLElement,
		);
		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByText("Adicionar contatos — Clientes do açougue"),
		).toBeInTheDocument();
		await user.click(await within(dialog).findByLabelText(/Ana Lima/));
		expect(
			mock
				.last("GET", /\/v1\/contacts$/)
				?.url.searchParams.get("excludeListId"),
		).toBe("l1");
		await user.click(
			within(dialog).getByRole("button", { name: "INCLUIR SELECIONADOS (1)" }),
		);
		await waitFor(() =>
			expect(mock.last("POST", /members/)?.body).toEqual({
				contactIds: ["c3"],
			}),
		);
		expect(toast.success).toHaveBeenCalledWith(
			"1 contato(s) incluído(s) na lista.",
		);
		await user.click(
			screen.getByRole("button", { name: "Remover Carlos Santos da lista" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Carlos Santos removido da lista.",
			),
		);
	});

	it("shows the add-members selection error as a toast", async () => {
		const mock = api();
		mock.on("POST /v1/contact-lists/l1/members", () =>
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
		renderWithProviders(<ContactListDetailPage id="l1" />);
		await screen.findByRole("link", { name: "Carlos Santos" });
		await user.click(
			screen.getAllByRole("button", {
				name: /Adicionar contatos/,
			})[0] as HTMLElement,
		);
		const dialog = await screen.findByRole("dialog");
		await user.click(await within(dialog).findByLabelText(/Ana Lima/));
		await user.click(
			within(dialog).getByRole("button", { name: "INCLUIR SELECIONADOS (1)" }),
		);
		await waitFor(() =>
			expect(toast.error).toHaveBeenCalledWith(
				"Há contatos indisponíveis ou de outra empresa na seleção.",
			),
		);
	});

	it("archives the list and goes back to the lists", async () => {
		const mock = api();
		mock.on(
			"DELETE /v1/contact-lists/l1",
			() => new Response(null, { status: 204 }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactListDetailPage id="l1" />);
		await user.click(
			await screen.findByRole("button", { name: /Excluir lista/ }),
		);
		expect(await screen.findByText("Excluir esta lista?")).toBeInTheDocument();
		await user.click(
			within(screen.getByRole("alertdialog")).getByRole("button", {
				name: "Excluir lista",
			}),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/contact-lists"),
		);
	});

	it("hides writes from who can only read, and shows not found and forbidden", async () => {
		const mock = api({
			...CRM_ME.member,
			permissions: { contact: ["read"] },
		});
		const first = renderWithProviders(<ContactListDetailPage id="l1" />);
		await screen.findByRole("link", { name: "Carlos Santos" });
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: /Remover/ }),
			).not.toBeInTheDocument(),
		);
		first.unmount();
		mock.on("GET /v1/contact-lists/l1", () => problem(404, "not_found"));
		const second = renderWithProviders(<ContactListDetailPage id="l1" />);
		expect(
			await screen.findByText("Lista não encontrada."),
		).toBeInTheDocument();
		second.unmount();
		mock.on("GET /v1/contact-lists/l1", () => problem(500, "internal"));
		const third = renderWithProviders(<ContactListDetailPage id="l1" />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		third.unmount();
		api(CRM_ME.none);
		renderWithProviders(<ContactListDetailPage id="l1" />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
