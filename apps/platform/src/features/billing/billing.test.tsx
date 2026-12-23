import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { kiosksPerformanceFixture } from "@/features/analytics/testing";
import { list, mockFetch, ok, problem } from "@/testing/fetch-mock";
import { renderWithProviders } from "@/testing/render";
import { routerSpy } from "@/testing/setup";
import { AccountGate } from "./components/account-gate";
import { PlanOverview } from "./components/plan-overview";
import {
	type Account,
	blockedMessage,
	formatTrialEnd,
	trialBanner,
} from "./model/account";

const signOut = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth-client", () => ({ authClient: { signOut } }));

const account = (patch: Partial<Account> = {}): Account => ({
	status: "trialing",
	plan: "trial",
	trialEndsAt: "2026-11-13T15:00:00Z",
	daysLeft: 3,
	hasAccess: true,
	trialDays: 30,
	...patch,
});

describe("account model", () => {
	it("blocked messages", () => {
		expect(blockedMessage(account({ status: "trial_expired" }))).toBe(
			"Seu período gratuito de 30 dias terminou. Sua conta e seus dados permanecem salvos — fale com a equipe OfertaHub para reabrir o teste ou ativar um plano.",
		);
		expect(blockedMessage(account({ status: "suspended" }))).toBe(
			"Esta conta está suspensa. Entre em contato com a equipe OfertaHub.",
		);
		expect(blockedMessage(account({ status: "canceled" }))).toMatch(
			/foi cancelada/,
		);
	});

	it("trial banner pluralizes the remaining days", () => {
		expect(trialBanner(account({ daysLeft: 1 }))).toBe(
			"Seu teste grátis termina em 1 dia.",
		);
		expect(trialBanner(account({ daysLeft: 2 }))).toBe(
			"Seu teste grátis termina em 2 dias.",
		);
		expect(trialBanner(account({ daysLeft: 0 }))).toBe(
			"Seu teste grátis termina hoje.",
		);
		expect(
			trialBanner(account({ status: "active", daysLeft: null })),
		).toBeNull();
		expect(formatTrialEnd("2026-11-13T15:00:00Z")).toBe("13/11/2026");
		expect(formatTrialEnd(null)).toBe("—");
	});
});

describe("AccountGate", () => {
	it("blocks an expired trial and signs out", async () => {
		signOut.mockImplementation(
			async (options: { fetchOptions: { onSuccess: () => void } }) =>
				options.fetchOptions.onSuccess(),
		);
		mockFetch({
			"GET /v1/account": () =>
				ok(account({ status: "trial_expired", hasAccess: false, daysLeft: 0 })),
		});
		renderWithProviders(
			<AccountGate>
				<p>painel</p>
			</AccountGate>,
		);
		expect(
			await screen.findByText(/dados permanecem salvos/),
		).toBeInTheDocument();
		expect(screen.queryByText("painel")).not.toBeInTheDocument();
		await userEvent.click(
			screen.getByRole("button", { name: "Sair da conta" }),
		);
		await waitFor(() => expect(routerSpy.push).toHaveBeenCalledWith("/login"));
	});

	it("blocks a suspended account", async () => {
		mockFetch({
			"GET /v1/account": () =>
				ok(account({ status: "suspended", hasAccess: false, daysLeft: null })),
		});
		renderWithProviders(
			<AccountGate>
				<p>painel</p>
			</AccountGate>,
		);
		expect(
			await screen.findByText(
				"Esta conta está suspensa. Entre em contato com a equipe OfertaHub.",
			),
		).toBeInTheDocument();
	});

	it("shows the trial banner over the panel", async () => {
		mockFetch({ "GET /v1/account": () => ok(account({ daysLeft: 2 })) });
		renderWithProviders(
			<AccountGate>
				<p>painel</p>
			</AccountGate>,
		);
		expect(await screen.findByText("painel")).toBeInTheDocument();
		expect(
			screen.getByText("Seu teste grátis termina em 2 dias."),
		).toBeInTheDocument();
	});

	it("passes an active account through, and opens when the check fails", async () => {
		mockFetch({
			"GET /v1/account": () =>
				ok(account({ status: "active", plan: "monthly", daysLeft: null })),
		});
		const { unmount } = renderWithProviders(
			<AccountGate>
				<p>painel</p>
			</AccountGate>,
		);
		expect(await screen.findByText("painel")).toBeInTheDocument();
		expect(screen.queryByText(/teste grátis termina/)).not.toBeInTheDocument();
		unmount();

		mockFetch({ "GET /v1/account": () => problem(500, "internal") });
		renderWithProviders(
			<AccountGate>
				<p>painel</p>
			</AccountGate>,
		);
		expect(await screen.findByText("painel")).toBeInTheDocument();
	});
});

describe("PlanOverview", () => {
	it("shows the plan, the trial end and the account's devices", async () => {
		mockFetch({
			"GET /v1/account": () => ok(account()),
			"GET /v1/stores": () =>
				list([
					{ id: "s1", name: "Centro" },
					{ id: "s2", name: "Bairro" },
				]),
			"GET /v1/analytics/kiosks-performance": () =>
				ok(kiosksPerformanceFixture()),
		});
		renderWithProviders(
			<PlanOverview now={new Date("2026-11-10T15:00:00Z")} />,
		);
		expect(screen.getByText("OfertaHub · Homologação")).toBeInTheDocument();
		expect(screen.getByText("Ambiente atual")).toBeInTheDocument();
		expect(await screen.findByText("Teste grátis")).toBeInTheDocument();
		expect(screen.getByText("Em teste grátis")).toBeInTheDocument();
		expect(screen.getByText("13/11/2026")).toBeInTheDocument();
		expect(
			await screen.findByText("Empresa com 2 lojas e 3 Totens cadastrados."),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"2 Totens habilitados. As ativações atuais são de teste, sem cobrança real.",
			),
		).toBeInTheDocument();
		expect(screen.getByText("Assinatura e pagamento")).toBeInTheDocument();
		expect(
			screen.getByText("Nenhum valor ou plano comercial fictício é exibido."),
		).toBeInTheDocument();
	});
});
