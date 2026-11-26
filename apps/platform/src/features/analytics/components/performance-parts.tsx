"use client";

import { Input } from "@offer-hub/ui/components/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { cn } from "@offer-hub/ui/lib/utils";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { ORIGIN_LABELS } from "@/features/dashboard/model/filters";
import { formatInt, share } from "@/features/dashboard/model/format";
import {
	DASHBOARD_ORIGINS,
	type DashboardOrigin,
} from "@/features/dashboard/model/types";
import { StoreSelect } from "@/features/shell/stores/store-select";
import type { PerformanceFilterState } from "../model/filters";

/** Loja · De · Até · Origem (+ "Datas e horários de Brasília"). */
export function PerformanceFilters({
	value,
	onChange,
	invalid,
	fetching,
}: {
	value: PerformanceFilterState;
	onChange: (patch: Partial<PerformanceFilterState>) => void;
	invalid: boolean;
	fetching: boolean;
}) {
	const t = useTranslations("Dashboard.performance");
	const id = useId();
	return (
		<div className="flex flex-col gap-2">
			<div className="flex flex-wrap items-end gap-3">
				<div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none">
					<span className="font-medium text-muted-foreground text-xs">
						{t("store")}
					</span>
					<StoreSelect
						value={value.store}
						onChange={(store) => onChange({ store })}
						label={t("store")}
						className="sm:w-52"
					/>
				</div>
				<label
					htmlFor={`${id}-from`}
					className="flex flex-col gap-1 font-medium text-muted-foreground text-xs"
				>
					{t("from")}
					<Input
						id={`${id}-from`}
						type="date"
						value={value.from}
						aria-invalid={invalid}
						onChange={(event) => onChange({ from: event.target.value })}
						className="h-9 w-40"
					/>
				</label>
				<label
					htmlFor={`${id}-to`}
					className="flex flex-col gap-1 font-medium text-muted-foreground text-xs"
				>
					{t("to")}
					<Input
						id={`${id}-to`}
						type="date"
						value={value.to}
						aria-invalid={invalid}
						onChange={(event) => onChange({ to: event.target.value })}
						className="h-9 w-40"
					/>
				</label>
				<div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-none">
					<span className="font-medium text-muted-foreground text-xs">
						{t("origin")}
					</span>
					<Select
						value={value.origin}
						onValueChange={(origin) =>
							onChange({ origin: origin as DashboardOrigin })
						}
					>
						<SelectTrigger aria-label={t("origin")} className="h-9 sm:w-48">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{DASHBOARD_ORIGINS.map((origin) => (
								<SelectItem key={origin} value={origin}>
									{ORIGIN_LABELS[origin]}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<span className="ml-auto pb-2 text-muted-foreground text-xs">
					{t("hint")}
				</span>
			</div>
			{invalid ? (
				<p role="alert" className="text-destructive text-xs">
					{t("invalidRange")}
				</p>
			) : fetching ? (
				<p role="status" className="text-muted-foreground text-xs">
					{t("loading")}
				</p>
			) : null}
		</div>
	);
}

export type StatTone = "green" | "blue" | "amber" | "purple";

const STAT_TONES: Record<StatTone, { bar: string; text: string }> = {
	green: { bar: "before:bg-chart-1", text: "text-chart-1" },
	blue: { bar: "before:bg-chart-2", text: "text-chart-2" },
	amber: { bar: "before:bg-chart-4", text: "text-chart-4" },
	purple: { bar: "before:bg-chart-3", text: "text-chart-3" },
};

export type Stat = {
	label: string;
	value: string;
	note: string;
	tone: StatTone;
};

/** Stat cards with a colored top border (Lojas / Totens). */
export function StatCards({ items }: { items: Stat[] }) {
	return (
		<div
			className={cn(
				"grid min-w-0 @xl/main:grid-cols-2 grid-cols-1 gap-4",
				items.length === 5 ? "@5xl/main:grid-cols-5" : "@5xl/main:grid-cols-4",
			)}
		>
			{items.map((item) => {
				const tone = STAT_TONES[item.tone];
				return (
					<article
						key={item.label}
						aria-label={item.label}
						className={cn(
							"relative flex flex-col gap-1 overflow-hidden rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 before:absolute before:inset-x-0 before:top-0 before:h-0.5",
							tone.bar,
						)}
					>
						<div className="flex items-center justify-between text-muted-foreground text-sm">
							<span className="truncate">{item.label}</span>
							<ArrowUpRight className={cn("size-4", tone.text)} />
						</div>
						<span
							className={cn(
								"font-heading font-semibold text-3xl tabular-nums tracking-tight",
								tone.text,
							)}
						>
							{item.value}
						</span>
						<span className="text-muted-foreground text-xs">{item.note}</span>
					</article>
				);
			})}
		</div>
	);
}

/** Horizontal bars of one measure per item (relative to the largest). */
export function BarList({
	items,
	color,
	emptyText,
}: {
	items: { key: string; label: string; value: number }[];
	color: string;
	emptyText?: string;
}) {
	if (items.length === 0)
		return <p className="text-muted-foreground text-sm">{emptyText}</p>;
	const max = Math.max(...items.map((i) => i.value));
	return (
		<ul className="flex flex-col gap-3">
			{items.map((item) => (
				<li key={item.key} className="flex flex-col gap-1">
					<div className="flex items-center justify-between gap-2 text-xs">
						<span className="truncate">{item.label}</span>
						<span className="font-semibold tabular-nums">
							{formatInt(item.value)}
						</span>
					</div>
					<div className="h-2 rounded-full bg-muted">
						<div
							className="h-full rounded-full transition-[width] duration-500"
							style={{
								width: `${max === 0 ? 0 : share(item.value, max)}%`,
								background: color,
							}}
						/>
					</div>
				</li>
			))}
		</ul>
	);
}

/** Card wrapper of the analytics sections. */
export function Panel({
	title,
	badge,
	children,
	className,
}: {
	title: string;
	badge?: string;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<section
			aria-label={title}
			className={cn(
				"flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-5",
				className,
			)}
		>
			<header className="flex items-center justify-between gap-2">
				<h2 className="font-heading font-semibold text-base tracking-tight">
					{title}
				</h2>
				{badge ? (
					<span className="rounded-full bg-secondary px-2 py-0.5 font-medium text-secondary-foreground text-xs">
						{badge}
					</span>
				) : null}
			</header>
			{children}
		</section>
	);
}
