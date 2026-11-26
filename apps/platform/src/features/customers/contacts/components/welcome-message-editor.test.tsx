import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { DEFAULT_WELCOME_MESSAGE } from "../model/welcome";
import { CRM_ME, OTHER_STORE_ID, STORE_ID, STORES } from "../testing";
import { WelcomeDialog } from "./welcome-dialog";
import { WelcomeMessageEditor } from "./welcome-message-editor";

vi.mock("sonner", () => ({
	toast: { error: vi.fn(), success: vi.fn(), message: vi.fn() },
}));

function api() {
	return mockFetch({
		"GET /v1/me": () => ok(CRM_ME.owner),
		"GET /v1/stores": () => list(STORES),
		"GET /v1/welcome-messages/.+": (req) =>
			ok({
				storeId: req.url.pathname.split("/").at(-1),
				body: DEFAULT_WELCOME_MESSAGE,
				isDefault: true,
				updatedAt: null,
			}),
		"PUT /v1/welcome-messages/.+": (req) =>
			ok({
				storeId: STORE_ID,
				body: (req.body as { body: string }).body,
				isDefault: false,
				updatedAt: "2026-10-27T12:00:00.000Z",
			}),
		"POST /v1/welcome-messages/improve": () =>
			ok({ body: "Oi [NOME]! Que bom ter você no [LOJA]." }),
	});
}

describe("WelcomeMessageEditor", () => {
	it("loads the store's message and previews it with a sample", async () => {
		api();
		renderWithProviders(<WelcomeMessageEditor storeId={STORE_ID} />);
		expect(await screen.findByText("Mensagem padrão")).toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByTestId("welcome-preview")).toHaveTextContent(
				"Olá Maria, agradecemos pela visita no Mercado Centro",
			),
		);
	});

	it("inserts placeholders, warns when one is missing and validates empty", async () => {
		api();
		const user = userEvent.setup();
		renderWithProviders(<WelcomeMessageEditor storeId={STORE_ID} />);
		const textarea = await screen.findByLabelText("Mensagem");
		await waitFor(() => expect(textarea).toHaveValue(DEFAULT_WELCOME_MESSAGE));
		await user.clear(textarea);
		await user.tab();
		expect(await screen.findByText("Informe a mensagem.")).toBeInTheDocument();
		await user.type(textarea, "Oi ");
		await user.click(screen.getByRole("button", { name: "Inserir [NOME]" }));
		expect(textarea).toHaveValue("Oi [NOME]");
		expect(screen.getByText("A mensagem não usa [LOJA].")).toBeInTheDocument();
		expect(screen.getByText("9/1000")).toBeInTheDocument();
	});

	it("improves with AI and saves", async () => {
		const mock = api();
		const user = userEvent.setup();
		renderWithProviders(<WelcomeMessageEditor storeId={STORE_ID} />);
		const textarea = await screen.findByLabelText("Mensagem");
		await waitFor(() => expect(textarea).toHaveValue(DEFAULT_WELCOME_MESSAGE));
		await user.click(screen.getByRole("button", { name: /Melhorar com IA/ }));
		await waitFor(() =>
			expect(textarea).toHaveValue("Oi [NOME]! Que bom ter você no [LOJA]."),
		);
		await user.click(screen.getByRole("button", { name: /Salvar mensagem/ }));
		await waitFor(() =>
			expect(mock.last("PUT", /welcome/)?.body).toEqual({
				body: "Oi [NOME]! Que bom ter você no [LOJA].",
			}),
		);
		expect(toast.success).toHaveBeenCalledWith(
			"Mensagem de boas-vindas salva.",
			{ description: "O envio depende do canal de mensagens conectado." },
		);
	});

	it("shows the AI failure as a toast and the load failure with retry", async () => {
		const mock = api();
		mock.on("POST /v1/welcome-messages/improve", () =>
			problem(503, "unavailable", { title: "A IA está indisponível." }),
		);
		const user = userEvent.setup();
		const { unmount } = renderWithProviders(
			<WelcomeMessageEditor storeId={STORE_ID} />,
		);
		await screen.findByText("Mensagem padrão");
		await user.click(screen.getByRole("button", { name: /Melhorar com IA/ }));
		await waitFor(() => expect(toast.error).toHaveBeenCalled());
		unmount();

		mock.on("GET /v1/welcome-messages/.+", () => problem(500, "internal"));
		renderWithProviders(<WelcomeMessageEditor storeId={STORE_ID} />);
		expect(
			await screen.findByText(
				"Não foi possível carregar a mensagem desta loja.",
			),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
	});
});

describe("WelcomeDialog", () => {
	it("edits the message of the store chosen in the dialog", async () => {
		const mock = api();
		renderWithProviders(
			<WelcomeDialog
				open
				onOpenChange={() => {}}
				initialStoreId={OTHER_STORE_ID}
			/>,
		);
		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByText("Configurar mensagem de boas-vindas"),
		).toBeInTheDocument();
		await within(dialog).findByText("Mensagem padrão");
		expect(mock.last("GET", /welcome/)?.url.pathname).toBe(
			`/v1/welcome-messages/${OTHER_STORE_ID}`,
		);
	});

	it("falls back to the first store for 'Todas as lojas'", async () => {
		const mock = api();
		renderWithProviders(
			<WelcomeDialog open onOpenChange={() => {}} initialStoreId="all" />,
		);
		await waitFor(() =>
			expect(mock.last("GET", /welcome/)?.url.pathname).toBe(
				`/v1/welcome-messages/${STORE_ID}`,
			),
		);
	});
});
