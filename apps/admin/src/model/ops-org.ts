export type OpsPlan = "trial" | "monthly" | "annual";
export type OpsStatus = "trialing" | "active" | "suspended" | "canceled";

export type OpsOrganization = {
	id: string;
	name: string;
	slug: string;
	createdAt: string;
	ownerEmail: string | null;
	ownerName: string | null;
	plan: OpsPlan | null;
	status: OpsStatus | null;
	trialEndsAt: string | null;
	subscriptionUpdatedAt: string | null;
};

export const OPS_PLAN_LABELS: Record<OpsPlan, string> = {
	trial: "Teste grátis",
	monthly: "Mensal",
	annual: "Anual",
};

export const OPS_STATUS_LABELS: Record<OpsStatus, string> = {
	trialing: "Em teste",
	active: "Ativa",
	suspended: "Suspensa",
	canceled: "Cancelada",
};

export function formatOpsPlan(plan: OpsPlan | null | undefined): string {
	if (!plan) return "—";
	return OPS_PLAN_LABELS[plan] ?? plan;
}

export function formatOpsStatus(status: OpsStatus | null | undefined): string {
	if (!status) return "—";
	return OPS_STATUS_LABELS[status] ?? status;
}

const trialEndFormat = new Intl.DateTimeFormat("pt-BR", {
	timeZone: "America/Sao_Paulo",
	day: "2-digit",
	month: "2-digit",
	year: "numeric",
});

export function formatTrialEndsAt(iso: string | null | undefined): string {
	if (!iso) return "—";
	return trialEndFormat.format(new Date(iso));
}

/** Parses days from a prompt; defaults to `fallback` when empty or invalid. */
export function parseExtendTrialDays(
	raw: string | null,
	fallback = 30,
): number {
	if (raw === null) return fallback;
	const trimmed = raw.trim();
	if (!trimmed) return fallback;
	const n = Number.parseInt(trimmed, 10);
	if (!Number.isFinite(n) || n < 1) return fallback;
	return Math.min(n, 3650);
}
