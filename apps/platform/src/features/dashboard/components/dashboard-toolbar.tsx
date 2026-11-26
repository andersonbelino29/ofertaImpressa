"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@offer-hub/ui/components/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { cn } from "@offer-hub/ui/lib/utils";
import { Bell, CalendarDays, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { StoreSelect } from "@/features/shell/stores/store-select";
import {
	type DashboardParams,
	ORIGIN_LABELS,
	PERIOD_LABELS,
} from "../model/filters";
import { PERIOD_PRESETS, type PeriodPreset } from "../model/period";
import { DASHBOARD_ORIGINS, type DashboardOrigin } from "../model/types";

/** Período · Loja · Origem · avisos operacionais (sino). */
export function DashboardToolbar({
	params,
	onChange,
	alerts,
}: {
	params: DashboardParams;
	onChange: (patch: Partial<DashboardParams>) => void;
	alerts: { storesWithoutOffers: number; inactiveKiosks: number } | null;
}) {
	const t = useTranslations("Dashboard.toolbar");
	const pending =
		(alerts?.storesWithoutOffers ?? 0) + (alerts?.inactiveKiosks ?? 0);
	return (
		<div className="flex @3xl/main:w-auto w-full min-w-0 flex-wrap items-center gap-2">
			<Select
				value={params.period}
				onValueChange={(value) => onChange({ period: value as PeriodPreset })}
			>
				<SelectTrigger
					aria-label={t("period")}
					className="h-9 min-w-0 flex-1 sm:w-44 sm:flex-none"
				>
					<CalendarDays className="text-muted-foreground" />
					<SelectValue />
				</SelectTrigger>
				<SelectContent>
					{PERIOD_PRESETS.map((preset) => (
						<SelectItem key={preset} value={preset}>
							{PERIOD_LABELS[preset]}
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			<StoreSelect
				value={params.store}
				onChange={(store) => onChange({ store })}
				label={t("store")}
				className="flex-1 sm:w-48 sm:flex-none"
			/>
			<Select
				value={params.origin}
				onValueChange={(value) =>
					onChange({ origin: value as DashboardOrigin })
				}
			>
				<SelectTrigger
					aria-label={t("origin")}
					className="h-9 min-w-0 flex-1 sm:w-48 sm:flex-none"
				>
					<Layers className="text-muted-foreground" />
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
			<Popover>
				<PopoverTrigger asChild>
					<Button
						variant="outline"
						size="icon-lg"
						aria-label={t("alerts")}
						className="relative"
					>
						<Bell />
						{pending > 0 ? (
							<span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-background" />
						) : null}
					</Button>
				</PopoverTrigger>
				<PopoverContent align="end" className="w-72">
					<p className="font-medium text-sm">{t("alertsTitle")}</p>
					<p className="mt-1 text-muted-foreground text-sm">
						{t("alertsBody", {
							stores: alerts?.storesWithoutOffers ?? 0,
							kiosks: alerts?.inactiveKiosks ?? 0,
						})}
					</p>
					<a
						href="#insights"
						className="mt-2 inline-block font-medium text-primary text-sm hover:underline"
					>
						{t("alertsLink")}
					</a>
				</PopoverContent>
			</Popover>
		</div>
	);
}

/** "De" / "Até" of the custom period, with the 366-day rule. */
export function CustomRange({
	from,
	to,
	invalid,
	onChange,
}: {
	from: string;
	to: string;
	invalid: boolean;
	onChange: (patch: { from?: string; to?: string }) => void;
}) {
	const t = useTranslations("Dashboard.toolbar");
	const id = useId();
	return (
		<div className="flex flex-wrap items-end gap-3 rounded-xl bg-card p-3 shadow-sm ring-1 ring-foreground/10">
			<label
				htmlFor={`${id}-from`}
				className="flex flex-col gap-1 text-muted-foreground text-xs"
			>
				{t("from")}
				<Input
					id={`${id}-from`}
					type="date"
					value={from}
					aria-invalid={invalid}
					onChange={(event) => onChange({ from: event.target.value })}
					className="h-9 w-40"
				/>
			</label>
			<label
				htmlFor={`${id}-to`}
				className="flex flex-col gap-1 text-muted-foreground text-xs"
			>
				{t("to")}
				<Input
					id={`${id}-to`}
					type="date"
					value={to}
					aria-invalid={invalid}
					onChange={(event) => onChange({ to: event.target.value })}
					className="h-9 w-40"
				/>
			</label>
			<span
				role={invalid ? "alert" : undefined}
				className={cn(
					"pb-2 text-xs",
					invalid ? "text-destructive" : "text-muted-foreground",
				)}
			>
				{invalid ? t("invalidRange") : t("maxDays")}
			</span>
		</div>
	);
}
