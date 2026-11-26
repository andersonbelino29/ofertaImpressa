"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import {
	ArrowUpRight,
	Eye,
	EyeOff,
	type LucideIcon,
	MonitorSmartphone,
	RefreshCw,
	Store,
	Tag,
	UserPlus,
	Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import {
	formatInt,
	formatOptionalPercent,
	formatPercent,
	variationLabel,
} from "../model/format";
import type { DashboardKpis, Variation } from "../model/types";
import { InfoTip } from "./section-card";

type Tone = "green" | "blue" | "purple" | "amber";

const TONES: Record<Tone, { border: string; well: string; rate: string }> = {
	green: {
		border: "before:bg-chart-1",
		well: "bg-chart-1/12 text-chart-1",
		rate: "text-chart-1",
	},
	blue: {
		border: "before:bg-chart-2",
		well: "bg-chart-2/12 text-chart-2",
		rate: "text-chart-2",
	},
	purple: {
		border: "before:bg-chart-3",
		well: "bg-chart-3/12 text-chart-3",
		rate: "text-chart-3",
	},
	amber: {
		border: "before:bg-chart-4",
		well: "bg-chart-4/12 text-chart-4",
		rate: "text-chart-4",
	},
};

function VariationLine({
	variation,
	note,
}: {
	variation: Variation;
	note: string;
}) {
	const label = variationLabel(variation);
	return (
		<div className="mt-auto flex flex-col gap-0.5 pt-3 text-xs">
			<span
				className={cn(
					"font-semibold",
					label.tone === "down" ? "text-destructive" : "text-primary",
				)}
			>
				{label.text}
			</span>
			<span className="text-muted-foreground">{note}</span>
		</div>
	);
}

function KpiCard({
	title,
	tooltip,
	icon: Icon,
	tone,
	value,
	rate,
	extra,
	variation,
	note,
	href,
	children,
}: {
	title: string;
	tooltip: string;
	icon: LucideIcon;
	tone: Tone;
	value: string;
	rate?: { value: string; label: string };
	extra?: ReactNode;
	variation: Variation;
	note: string;
	href?: string;
	children?: ReactNode;
}) {
	const t = useTranslations("Dashboard.kpi");
	const style = TONES[tone];
	return (
		<article
			aria-label={title}
			className={cn(
				"relative flex min-w-0 flex-col overflow-hidden rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 before:absolute before:inset-x-0 before:top-0 before:h-0.5 sm:p-5",
				style.border,
			)}
		>
			<div className="flex items-start justify-between gap-2">
				<span
					className={cn(
						"flex size-8 items-center justify-center rounded-lg",
						style.well,
					)}
				>
					<Icon className="size-4" />
				</span>
				{href ? (
					<Link
						href={href}
						aria-label={`${t("open")} ${title}`}
						className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
					>
						<ArrowUpRight className="size-4" />
					</Link>
				) : null}
			</div>
			<div className="mt-3 flex items-center gap-1 text-muted-foreground text-sm">
				<span className="truncate">{title}</span>
				<InfoTip text={tooltip} label={`Sobre: ${title}`} />
			</div>
			<div className="mt-1 flex items-end justify-between gap-3">
				<span className="font-heading font-semibold text-3xl tabular-nums tracking-tight">
					{value}
				</span>
				{rate ? (
					<div className="flex min-w-0 flex-col items-end border-border border-l pl-3 text-right">
						<span
							className={cn(
								"font-heading font-semibold text-xl tabular-nums",
								style.rate,
							)}
						>
							{rate.value}
						</span>
						<span className="text-[11px] text-muted-foreground leading-tight">
							{rate.label}
						</span>
					</div>
				) : null}
			</div>
			{extra}
			{children}
			<VariationLine variation={variation} note={note} />
		</article>
	);
}

/** Five Totem silhouettes: green = enabled, grey = not (as in the MVP). */
const SLOTS = [1, 2, 3, 4, 5];

function KioskStrip({ active, total }: { active: number; total: number }) {
	return (
		<div className="mt-3 flex gap-1.5" aria-hidden>
			{SLOTS.map((slot) => (
				<MonitorSmartphone
					key={slot}
					className={cn(
						"size-5",
						slot <= active
							? "text-primary"
							: slot <= total
								? "text-muted-foreground"
								: "text-muted-foreground/30",
					)}
				/>
			))}
		</div>
	);
}

/** The 8 KPI cards (4×2 on wide screens). */
export function KpiGrid({ kpis }: { kpis: DashboardKpis }) {
	const t = useTranslations("Dashboard.kpi");
	const vs = t("vsPrevious");
	const ofImpressions = t("ofImpressions");
	const flowNote =
		kpis.impressions.flowNote === "incomplete"
			? t("flowIncomplete")
			: kpis.impressions.flowNote === "zero"
				? t("flowZero")
				: null;
	return (
		<div className="grid min-w-0 @5xl/main:grid-cols-4 @xl/main:grid-cols-2 grid-cols-1 gap-4">
			<KpiCard
				title={t("impressions.title")}
				tooltip={t("impressions.tooltip")}
				icon={Eye}
				tone="green"
				value={formatInt(kpis.impressions.value)}
				rate={{
					value: formatOptionalPercent(kpis.impressions.flowRate),
					label: t("ofFlow"),
				}}
				extra={
					flowNote ? (
						<p className="mt-2 text-chart-4 text-xs">{flowNote}</p>
					) : null
				}
				variation={kpis.impressions.variation}
				note={vs}
			/>
			<KpiCard
				title={t("newContacts.title")}
				tooltip={t("newContacts.tooltip")}
				icon={UserPlus}
				tone="blue"
				value={formatInt(kpis.newContacts.value)}
				rate={{
					value: formatPercent(kpis.newContacts.rate),
					label: ofImpressions,
				}}
				variation={kpis.newContacts.variation}
				note={vs}
			/>
			<KpiCard
				title={t("declined.title")}
				tooltip={t("declined.tooltip")}
				icon={EyeOff}
				tone="purple"
				value={formatInt(kpis.declined.value)}
				rate={{
					value: formatPercent(kpis.declined.rate),
					label: ofImpressions,
				}}
				variation={kpis.declined.variation}
				note={vs}
			/>
			<KpiCard
				title={t("registered.title")}
				tooltip={t("registered.tooltip")}
				icon={RefreshCw}
				tone="amber"
				value={formatInt(kpis.registered.value)}
				rate={{
					value: formatPercent(kpis.registered.rate),
					label: ofImpressions,
				}}
				variation={kpis.registered.variation}
				note={vs}
			/>
			<KpiCard
				title={t("activeOffers.title")}
				tooltip={t("activeOffers.tooltip")}
				icon={Tag}
				tone="green"
				value={formatInt(kpis.activeOffers.promotions)}
				variation={kpis.activeOffers.variation}
				note={t("activeOffers.note", { items: kpis.activeOffers.items })}
				href="/promotions"
			/>
			<KpiCard
				title={t("stores.title")}
				tooltip={t("stores.tooltip")}
				icon={Store}
				tone="blue"
				value={formatInt(kpis.monitoredStores.value)}
				variation={kpis.monitoredStores.variation}
				note={t("stores.note")}
				href="/stores"
			/>
			<KpiCard
				title={t("kiosks.title")}
				tooltip={t("kiosks.tooltip")}
				icon={MonitorSmartphone}
				tone="green"
				value={`${formatInt(kpis.kiosks.active)}/${formatInt(kpis.kiosks.total)}`}
				variation={kpis.kiosks.variation}
				note={t("kiosks.note")}
				href="/kiosks"
			>
				<KioskStrip active={kpis.kiosks.active} total={kpis.kiosks.total} />
			</KpiCard>
			<KpiCard
				title={t("base.title")}
				tooltip={t("base.tooltip")}
				icon={Users}
				tone="purple"
				value={formatInt(kpis.contactsBase.value)}
				variation={kpis.contactsBase.variation}
				note={vs}
				href="/contacts"
			/>
		</div>
	);
}
