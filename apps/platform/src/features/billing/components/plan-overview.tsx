"use client";

import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { CreditCard, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useKiosksPerformance } from "@/features/analytics/api/hooks";
import {
	defaultPerformanceFilters,
	performanceQueryOf,
} from "@/features/analytics/model/filters";
import { brasiliaToday } from "@/features/dashboard/model/period";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useAccount } from "../api/account-api";
import { formatTrialEnd, PLAN_LABELS, STATUS_LABELS } from "../model/account";

/** Configurações › Planos: the account's plan (homologation, no real charge). */
export function PlanOverview({ now }: { now?: Date } = {}) {
	const t = useTranslations("Account.plan");
	const account = useAccount();
	const stores = useStoreOptions();
	const today = useMemo(() => brasiliaToday(now ?? new Date()), [now]);
	const kiosks = useKiosksPerformance(
		performanceQueryOf(defaultPerformanceFilters(today)),
	);
	const totals = kiosks.data?.totals;

	return (
		<div className="grid min-w-0 @3xl/main:grid-cols-2 gap-4">
			<section
				aria-label={t("title")}
				className="flex flex-col gap-4 rounded-xl bg-linear-to-br from-card to-secondary/60 p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6"
			>
				<span className="inline-flex w-fit items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 font-medium text-secondary-foreground text-xs">
					<Sparkles className="size-3" />
					{t("current")}
				</span>
				<h2 className="font-heading font-semibold text-2xl tracking-tight">
					{t("title")}
				</h2>
				{account.data ? (
					<dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
						<div>
							<dt className="text-muted-foreground text-xs">{t("plan")}</dt>
							<dd className="font-medium">{PLAN_LABELS[account.data.plan]}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground text-xs">{t("status")}</dt>
							<dd className="font-medium">
								{STATUS_LABELS[account.data.status]}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground text-xs">
								{t("trialEnds")}
							</dt>
							<dd className="font-medium">
								{formatTrialEnd(account.data.trialEndsAt)}
							</dd>
						</div>
					</dl>
				) : (
					<Skeleton className="h-10 w-full" />
				)}
				<div className="flex flex-col gap-1 text-muted-foreground text-sm">
					<p>
						{t("summary", {
							stores: stores.data?.length ?? 0,
							kiosks: totals?.kiosks ?? 0,
						})}
					</p>
					<p>{t("enabled", { count: totals?.active ?? 0 })}</p>
				</div>
				<Link
					href="/kiosks"
					className="font-medium text-primary text-sm hover:underline"
				>
					{t("manage")}
				</Link>
			</section>
			<section
				aria-label={t("billingTitle")}
				className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm ring-1 ring-foreground/10 sm:p-6"
			>
				<span className="flex size-10 items-center justify-center rounded-lg bg-chart-2/12 text-chart-2">
					<CreditCard className="size-5" />
				</span>
				<h2 className="font-heading font-semibold text-lg">
					{t("billingTitle")}
				</h2>
				<p className="text-muted-foreground text-sm">{t("billingText")}</p>
				<p className="text-muted-foreground text-sm">{t("billingNote")}</p>
				<Link
					href="/kiosks"
					className="mt-auto font-medium text-primary text-sm hover:underline"
				>
					{t("devices")}
				</Link>
			</section>
		</div>
	);
}
