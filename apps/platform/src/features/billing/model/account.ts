/** `GET /v1/account` (billing). */
export type AccountStatus =
	| "trialing"
	| "active"
	| "trial_expired"
	| "suspended"
	| "canceled";

export type AccountPlan = "trial" | "monthly" | "annual";

export type Account = {
	status: AccountStatus;
	plan: AccountPlan;
	trialEndsAt: string | null;
	daysLeft: number | null;
	hasAccess: boolean;
	trialDays: number;
};

export const PLAN_LABELS: Record<AccountPlan, string> = {
	trial: "Teste grátis",
	monthly: "Plano Mensal",
	annual: "Plano Anual",
};

export const STATUS_LABELS: Record<AccountStatus, string> = {
	trialing: "Em teste grátis",
	active: "Ativa",
	trial_expired: "Teste grátis encerrado",
	suspended: "Suspensa",
	canceled: "Cancelada",
};

/** Message of the blocked screen (same texts as the MVP login). */
export function blockedMessage(account: Account): string {
	switch (account.status) {
		case "trial_expired":
			return `Seu período gratuito de ${account.trialDays} dias terminou. Sua conta e seus dados permanecem salvos — fale com a equipe OfertaHub para reabrir o teste ou ativar um plano.`;
		case "suspended":
			return "Esta conta está suspensa. Entre em contato com a equipe OfertaHub.";
		default:
			return "Esta conta foi cancelada. Entre em contato com a equipe OfertaHub para reativar o acesso.";
	}
}

/** "Seu teste grátis termina em 2 dias." — null outside the trial. */
export function trialBanner(account: Account): string | null {
	if (account.status !== "trialing" || account.daysLeft === null) return null;
	if (account.daysLeft <= 0) return "Seu teste grátis termina hoje.";
	const unit = account.daysLeft === 1 ? "dia" : "dias";
	return `Seu teste grátis termina em ${account.daysLeft} ${unit}.`;
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
	timeZone: "America/Sao_Paulo",
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
});

/** `13/11/2026` (Brasília) or `—`. */
export function formatTrialEnd(iso: string | null): string {
	return iso ? dateFormat.format(new Date(iso)) : "—";
}
