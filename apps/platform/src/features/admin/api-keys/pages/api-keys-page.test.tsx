import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	authClientMock,
	authFailure,
	resetAuthClientMock,
} from "@/features/auth/testing/auth-client-mock";
import { ME, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { apiKeysApi } from "../api/api-keys-api";
import { ApiKeysPage } from "./api-keys-page";

vi.mock(
	"@/lib/auth-client",
	async () =>
		(await import("@/features/auth/testing/auth-client-mock")).authClientModule,
);

const OWNER = {
	...ME.owner,
	permissions: { apiKey: ["create", "read", "update", "delete"] },
};

const KEY = {
	id: "k1",
	name: "ERP da matriz",
	start: "org_Ab",
	enabled: true,
	createdAt: "2026-03-01T12:00:00.000Z",
	expiresAt: null,
	lastRequest: null,
	metadata: { profile: "standard" },
};

beforeEach(resetAuthClientMock);

describe("ApiKeysPage", () => {
	it("lists the organization keys masked, with the profile", async () => {
		authClientMock.apiKey.list.mockResolvedValue({
			data: { apiKeys: [KEY], total: 1 },
			error: null,
		});
		mockFetch({ "GET /v1/me": () => ok(OWNER) });
		renderWithProviders(<ApiKeysPage />);
		expect(await screen.findByText("ERP da matriz")).toBeInTheDocument();
		expect(screen.getByText("org_Ab••••••••")).toBeInTheDocument();
		expect(screen.getByText("Padrão")).toBeInTheDocument();
		expect(screen.getByText("Ainda não usada")).toBeInTheDocument();
		expect(authClientMock.apiKey.list).toHaveBeenCalledWith({
			query: { organizationId: "org-1", configId: "organization" },
		});
	});

	it("creates a key and shows it once with copy", async () => {
		const fetch = mockFetch({
			"GET /v1/me": () => ok(OWNER),
			"POST /v1/organization/api-keys": () =>
				ok({
					id: "k2",
					name: "BI",
					key: "org_secret123",
					start: "org_se",
					profile: "readonly",
				}),
		});
		renderWithProviders(<ApiKeysPage />);
		const user = userEvent.setup();
		const writeText = vi.spyOn(navigator.clipboard, "writeText");
		await user.click(await screen.findByRole("button", { name: "Nova chave" }));
		const dialog = await screen.findByRole("dialog");
		await user.click(
			within(dialog).getByRole("button", { name: "Criar chave" }),
		);
		expect(
			await within(dialog).findByText("Informe o nome da chave."),
		).toBeInTheDocument();
		await user.type(within(dialog).getByLabelText("Nome"), "BI");
		await user.click(
			within(dialog).getByRole("button", { name: "Criar chave" }),
		);
		expect(
			await within(dialog).findByDisplayValue("org_secret123"),
		).toBeInTheDocument();
		expect(fetch.last("POST", /api-keys/)?.body).toEqual({
			name: "BI",
			profile: "readonly",
		});
		await user.click(within(dialog).getByRole("button", { name: "Copiar" }));
		expect(writeText).toHaveBeenCalledWith("org_secret123");
		expect(
			within(dialog).getByRole("button", { name: "Copiada" }),
		).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Concluir" }));
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
	});

	it("shows the API error toast when creating fails", async () => {
		mockFetch({
			"GET /v1/me": () => ok(OWNER),
			"POST /v1/organization/api-keys": () => problem(403, "forbidden"),
		});
		renderWithProviders(<ApiKeysPage />);
		const user = userEvent.setup();
		await user.click(await screen.findByRole("button", { name: "Nova chave" }));
		const dialog = await screen.findByRole("dialog");
		await user.type(within(dialog).getByLabelText("Nome"), "BI");
		await user.click(
			within(dialog).getByRole("button", { name: "Criar chave" }),
		);
		await waitFor(() =>
			expect(
				within(dialog).queryByDisplayValue(/org_/),
			).not.toBeInTheDocument(),
		);
		expect(
			within(dialog).getByRole("button", { name: "Criar chave" }),
		).toBeEnabled();
	});

	it("revokes after confirming", async () => {
		authClientMock.apiKey.list.mockResolvedValue({
			data: { apiKeys: [KEY], total: 1 },
			error: null,
		});
		mockFetch({ "GET /v1/me": () => ok(OWNER) });
		renderWithProviders(<ApiKeysPage />);
		const user = userEvent.setup();
		await user.click(await screen.findByRole("button", { name: "Revogar" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Revogar" }));
		await waitFor(() =>
			expect(authClientMock.apiKey.delete).toHaveBeenCalledWith({
				keyId: "k1",
				configId: "organization",
			}),
		);
	});

	it("keeps the dialog when revoking fails", async () => {
		authClientMock.apiKey.list.mockResolvedValue({
			data: { apiKeys: [KEY], total: 1 },
			error: null,
		});
		authClientMock.apiKey.delete.mockResolvedValueOnce(
			authFailure("FORBIDDEN", 403),
		);
		mockFetch({ "GET /v1/me": () => ok(OWNER) });
		renderWithProviders(<ApiKeysPage />);
		const user = userEvent.setup();
		await user.click(await screen.findByRole("button", { name: "Revogar" }));
		const dialog = await screen.findByRole("alertdialog");
		await user.click(within(dialog).getByRole("button", { name: "Revogar" }));
		await waitFor(() =>
			expect(authClientMock.apiKey.delete).toHaveBeenCalled(),
		);
		expect(screen.getByRole("alertdialog")).toBeInTheDocument();
	});

	it("shows the empty state, the error state and the forbidden state", async () => {
		mockFetch({ "GET /v1/me": () => ok(OWNER) });
		const first = renderWithProviders(<ApiKeysPage />);
		expect(await screen.findByText("Nenhuma chave criada")).toBeInTheDocument();
		first.unmount();

		authClientMock.apiKey.list.mockResolvedValueOnce(
			authFailure("FORBIDDEN", 403),
		);
		const second = renderWithProviders(<ApiKeysPage />);
		expect(
			await screen.findByText("Não foi possível carregar"),
		).toBeInTheDocument();
		second.unmount();

		mockFetch({ "GET /v1/me": () => ok(ME.member) });
		renderWithProviders(<ApiKeysPage />);
		expect(await screen.findByText("Sem permissão")).toBeInTheDocument();
	});
});

describe("apiKeysApi", () => {
	it("returns an empty list when Better Auth sends nothing", async () => {
		authClientMock.apiKey.list.mockResolvedValueOnce({
			data: null,
			error: null,
		});
		await expect(apiKeysApi.list("org-1")).resolves.toEqual([]);
	});
});
