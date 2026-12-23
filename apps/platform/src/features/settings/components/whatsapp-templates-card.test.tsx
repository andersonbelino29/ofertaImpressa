import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { whatsappTemplate } from "@/features/shell/whatsapp/testing";
import { mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { WhatsappTemplatesCard } from "./whatsapp-templates-card";

const toast = vi.hoisted(() => ({
	success: vi.fn(),
	error: vi.fn(),
	message: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));

const APPROVED = whatsappTemplate();
const PENDING = whatsappTemplate({
	id: "0190a000-0000-7000-8000-0000000000t2",
	name: "sabado_da_fruta",
	status: "pending",
	category: "utility",
	body: "Frutas frescas.",
});

function setup(
	templates: object[],
	routes: NonNullable<Parameters<typeof mockFetch>[0]> = {},
	canManage = true,
) {
	const api = mockFetch({
		"GET /v1/whatsapp/templates": () => ok(templates),
		...routes,
	});
	renderWithProviders(<WhatsappTemplatesCard canManage={canManage} />);
	return api;
}

describe("WhatsappTemplatesCard", () => {
	it("lists the templates with their review status and category", async () => {
		setup([APPROVED, PENDING]);
		expect(await screen.findByText("quinta_da_carne")).toBeInTheDocument();
		expect(screen.getByText("Aprovado")).toBeInTheDocument();
		expect(screen.getByText("Em análise")).toBeInTheDocument();
		expect(screen.getByText("Marketing")).toBeInTheDocument();
		expect(screen.getByText("Utilidade")).toBeInTheDocument();
		expect(screen.getByText("Frutas frescas.")).toBeInTheDocument();
	});

	it("says when there is none, or when loading fails", async () => {
		setup([]);
		expect(await screen.findByText(/Nenhum modelo ainda/)).toBeInTheDocument();
	});

	it("shows the load error", async () => {
		setup([], { "GET /v1/whatsapp/templates": () => problem(500, "internal") });
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível carregar os modelos.",
		);
	});

	it("validates, then sends a new template to Meta's review", async () => {
		const api = setup([], {
			"POST /v1/whatsapp/templates": () => ok(PENDING),
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Novo modelo" }),
		);
		await user.click(
			screen.getByRole("button", { name: "Enviar para análise" }),
		);
		expect(
			screen.getAllByText("Informe nome e texto do modelo.").length,
		).toBeGreaterThan(0);
		expect(api.requests.some((r) => r.method === "POST")).toBe(false);

		await user.type(screen.getByLabelText("Nome do modelo"), "Nome Ruim");
		await user.type(screen.getByLabelText("Texto"), "Ofertas da semana");
		await user.click(
			screen.getByRole("button", { name: "Enviar para análise" }),
		);
		expect(
			screen.getByText(/Use só letras minúsculas, números e _/, {
				selector: "p",
			}),
		).toBeInTheDocument();

		const name = screen.getByLabelText("Nome do modelo");
		await user.clear(name);
		await user.type(name, "quinta_da_carne");
		await user.click(
			screen.getByRole("button", { name: "Enviar para análise" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Modelo enviado para análise da Meta.",
			),
		);
		expect(api.last("POST", /templates$/)?.body).toEqual({
			name: "quinta_da_carne",
			category: "marketing",
			body: "Ofertas da semana",
		});
		expect(
			screen.queryByRole("button", { name: "Enviar para análise" }),
		).not.toBeInTheDocument();
	});

	it("puts the API's field error under the field", async () => {
		setup([], {
			"POST /v1/whatsapp/templates": () =>
				problem(409, "conflict", {
					errors: [
						{ path: "name", message: "Já existe um modelo com esse nome." },
					],
				}),
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Novo modelo" }),
		);
		await user.type(screen.getByLabelText("Nome do modelo"), "quinta");
		await user.type(screen.getByLabelText("Texto"), "Oi");
		await user.click(
			screen.getByRole("button", { name: "Enviar para análise" }),
		);
		expect(
			await screen.findByText("Já existe um modelo com esse nome."),
		).toBeInTheDocument();
		expect(toast.error).toHaveBeenCalled();
	});

	it("picks the category and cancels the form", async () => {
		const api = setup([], {
			"POST /v1/whatsapp/templates": () => ok(APPROVED),
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", { name: "Novo modelo" }),
		);
		await user.click(screen.getByRole("combobox"));
		await user.click(await screen.findByRole("option", { name: "Utilidade" }));
		await user.type(screen.getByLabelText("Nome do modelo"), "aviso");
		await user.type(screen.getByLabelText("Texto"), "Seu pedido");
		await user.click(
			screen.getByRole("button", { name: "Enviar para análise" }),
		);
		await waitFor(() =>
			expect(api.last("POST", /templates$/)?.body).toMatchObject({
				category: "utility",
			}),
		);
		await user.click(screen.getByRole("button", { name: "Novo modelo" }));
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(screen.queryByLabelText("Nome do modelo")).not.toBeInTheDocument();
	});

	it("syncs the review status", async () => {
		const api = setup([PENDING], {
			"POST /v1/whatsapp/templates/sync": () =>
				ok([{ ...PENDING, status: "approved" }]),
		});
		await userEvent.click(
			await screen.findByRole("button", { name: "Atualizar status" }),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith(
				"Status dos modelos atualizado.",
			),
		);
		expect(api.last("POST", /sync$/)).toBeTruthy();
		expect(await screen.findByText("Aprovado")).toBeInTheDocument();
	});

	it("toasts a failed sync", async () => {
		setup([PENDING], {
			"POST /v1/whatsapp/templates/sync": () =>
				problem(502, "whatsapp_unavailable"),
		});
		await userEvent.click(
			await screen.findByRole("button", { name: "Atualizar status" }),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});

	it("deletes a template after confirming, and toasts a failure", async () => {
		let fail = true;
		const api = setup([APPROVED], {
			[`DELETE /v1/whatsapp/templates/${APPROVED.id}`]: () =>
				fail
					? problem(502, "whatsapp_unavailable")
					: new Response(null, { status: 204 }),
		});
		const user = userEvent.setup();
		await user.click(
			await screen.findByRole("button", {
				name: "Excluir o modelo quinta_da_carne",
			}),
		);
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Excluir",
			}),
		);
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		fail = false;
		await user.click(
			screen.getByRole("button", { name: "Excluir o modelo quinta_da_carne" }),
		);
		await user.click(
			within(await screen.findByRole("alertdialog")).getByRole("button", {
				name: "Excluir",
			}),
		);
		await waitFor(() =>
			expect(toast.success).toHaveBeenCalledWith("Modelo excluído."),
		);
		expect(api.requests.filter((r) => r.method === "DELETE")).toHaveLength(2);
	});

	it("is read-only without permission to manage", async () => {
		setup([APPROVED], {}, false);
		expect(await screen.findByText("quinta_da_carne")).toBeInTheDocument();
		for (const name of ["Novo modelo", "Atualizar status", /Excluir o modelo/])
			expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
	});
});
