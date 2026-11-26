import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { CRM_ME, contactFixture, messageFixture, STORES } from "../testing";
import { ContactDetailPage } from "./contact-detail-page";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

const C = contactFixture({
	id: "c1",
	notes: "Prefere carne",
	tags: ["VIP", "Açougue"],
	lastMessageAt: "2026-10-28T12:00:00.000Z",
});

function api(me: object = CRM_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/contacts/c1": () => ok(C),
		"GET /v1/contacts/c1/lists": () =>
			ok([{ id: "l1", name: "Clientes do açougue" }]),
		"GET /v1/conversations/.+/messages": () => ok([messageFixture()]),
	});
}

describe("ContactDetailPage", () => {
	it("shows the data, the lists and the conversation", async () => {
		api();
		renderWithProviders(<ContactDetailPage id="c1" />);
		expect(
			await screen.findByRole("heading", { name: "Carlos Santos", level: 1 }),
		).toBeInTheDocument();
		expect(screen.getByText("Prefere carne")).toBeInTheDocument();
		expect(screen.getByText("Totem")).toBeInTheDocument();
		expect(screen.getByText("Sim, desde 27/10/2026")).toBeInTheDocument();
		expect(
			await screen.findByRole("link", { name: "Clientes do açougue" }),
		).toHaveAttribute("href", "/contact-lists/l1");
		expect(await screen.findByText("Olá Carlos!")).toBeInTheDocument();
	});

	it("inactivates, edits and deletes", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/c1/status", () =>
			ok({ ...C, status: "inactive" }),
		);
		mock.on(
			"DELETE /v1/contacts/c1",
			() => new Response(null, { status: 204 }),
		);
		const user = userEvent.setup();
		renderWithProviders(<ContactDetailPage id="c1" />);
		await user.click(await screen.findByRole("button", { name: "Inativar" }));
		await waitFor(() =>
			expect(mock.last("POST", /status/)?.body).toEqual({ status: "inactive" }),
		);
		await waitFor(() => expect(toast.success).toHaveBeenCalled());
		await user.click(screen.getByRole("button", { name: /Editar/ }));
		const dialog = await screen.findByRole("dialog");
		expect(within(dialog).getByLabelText("Nome")).toHaveValue("Carlos Santos");
		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));
		await user.click(screen.getByRole("button", { name: /Excluir/ }));
		await user.click(
			await screen.findByRole("button", { name: "SIM, EXCLUIR" }),
		);
		await waitFor(() =>
			expect(routerSpy.push).toHaveBeenCalledWith("/contacts"),
		);
	});

	it("shows not found, errors and forbidden", async () => {
		const mock = api();
		mock.on("GET /v1/contacts/c1", () => problem(404, "not_found"));
		const first = renderWithProviders(<ContactDetailPage id="c1" />);
		expect(
			await screen.findByText("Contato não encontrado."),
		).toBeInTheDocument();
		first.unmount();
		mock.on("GET /v1/contacts/c1", () => problem(500, "internal"));
		const second = renderWithProviders(<ContactDetailPage id="c1" />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		second.unmount();
		api(CRM_ME.none);
		renderWithProviders(<ContactDetailPage id="c1" />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
