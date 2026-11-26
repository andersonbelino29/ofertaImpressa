import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { ContactImportPage } from "../pages/contact-import-page";
import { CRM_ME, STORE_ID, STORES } from "../testing";
import { ImportContactsForm } from "./import-contacts-form";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

function api(me: object = CRM_ME.owner) {
	return mockFetch({
		"GET /v1/me": () => ok(me),
		"GET /v1/stores": () => list(STORES),
		"POST /v1/contacts/imports": () =>
			ok({
				imported: 2,
				updated: 1,
				skipped: [{ row: 4, reason: "WhatsApp inválido" }],
			}),
	});
}

const csv = () => new File(["NOME;WHATSAPP"], "base.csv", { type: "text/csv" });

describe("ImportContactsForm", () => {
	it("asks for store and file, rejects other types, then shows the result", async () => {
		const mock = api();
		const user = userEvent.setup({ applyAccept: false });
		renderWithProviders(<ImportContactsForm />);
		expect(
			screen.getByRole("link", { name: /Baixar modelo padrão/ }),
		).toHaveAttribute(
			"href",
			"/modelos/OfertaHub_MODELO_Importacao_Contatos.xlsx",
		);
		await user.click(screen.getByRole("button", { name: /Importar/ }));
		expect(
			screen.getByText("Selecione a loja que vai receber os contatos."),
		).toBeInTheDocument();
		expect(
			screen.getByText("Escolha uma planilha .xlsx, .xls ou .csv."),
		).toBeInTheDocument();
		const input = screen.getByLabelText("Planilha");
		await user.upload(input, new File(["x"], "base.pdf"));
		expect(
			screen.getByText("Envie uma planilha .xlsx, .xls ou .csv."),
		).toBeInTheDocument();
		await user.upload(input, csv());
		expect(screen.getByText("base.csv")).toBeInTheDocument();
		expect(mock.requests.some((r) => r.method === "POST")).toBe(false);
	});

	it("imports into the store from the URL and lists skipped rows", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<ImportContactsForm initialStoreId={STORE_ID} />);
		await user.upload(screen.getByLabelText("Planilha"), csv());
		await user.click(screen.getByRole("button", { name: /Importar/ }));
		expect(
			await screen.findByText("Resultado da importação"),
		).toBeInTheDocument();
		expect(screen.getByText("Linha 4")).toBeInTheDocument();
		expect(screen.getByText("WhatsApp inválido")).toBeInTheDocument();
		expect(mock.last("POST", /imports/)).toBeTruthy();
		expect(toast.success).toHaveBeenCalledWith("2 contatos importados.");
		await user.click(
			screen.getByRole("button", { name: "Importar outra planilha" }),
		);
		expect(screen.getByLabelText("Planilha")).toBeInTheDocument();
	});

	it("puts server field errors next to the fields", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/imports", () =>
			problem(400, "invalid_input", {
				errors: [
					{ path: "storeId", message: "Selecione uma loja ativa." },
					{
						path: "file",
						message: "A planilha precisa das colunas NOME e WHATSAPP.",
					},
				],
			}),
		);
		const user = userEvent.setup();
		renderWithProviders(<ImportContactsForm initialStoreId={STORE_ID} />);
		await user.upload(screen.getByLabelText("Planilha"), csv());
		await user.click(screen.getByRole("button", { name: /Importar/ }));
		expect(
			await screen.findByText("Selecione uma loja ativa."),
		).toBeInTheDocument();
		expect(
			screen.getByText("A planilha precisa das colunas NOME e WHATSAPP."),
		).toBeInTheDocument();
	});

	it("toasts other failures", async () => {
		const mock = api();
		mock.on("POST /v1/contacts/imports", () => problem(500, "internal"));
		const user = userEvent.setup();
		renderWithProviders(<ImportContactsForm initialStoreId={STORE_ID} />);
		await user.upload(screen.getByLabelText("Planilha"), csv());
		await user.click(screen.getByRole("button", { name: /Importar/ }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
	});
});

describe("ContactImportPage", () => {
	it("renders the page for who can create and forbids the others", async () => {
		api();
		const { unmount } = renderWithProviders(<ContactImportPage />);
		expect(
			screen.getByRole("heading", { name: "Importar contatos" }),
		).toBeInTheDocument();
		unmount();
		api(CRM_ME.none);
		renderWithProviders(<ContactImportPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});
