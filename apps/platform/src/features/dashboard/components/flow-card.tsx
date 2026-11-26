"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Plus, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatInt, formatLongDate } from "../model/format";

/** Hero "Fluxo da loja · hoje": today's fiscal coupons of the selection. */
export function FlowCard({
	coupons,
	today,
	storeName,
	canInsert,
	disabled,
	onInsert,
}: {
	coupons: number;
	today: string;
	storeName: string;
	canInsert: boolean;
	disabled: boolean;
	onInsert: () => void;
}) {
	const t = useTranslations("Dashboard.flow");
	return (
		<section
			aria-label={t("eyebrow")}
			className="relative flex @3xl/main:flex-row flex-col @3xl/main:items-center gap-4 overflow-hidden rounded-xl bg-linear-to-br from-card via-card to-chart-2/10 p-4 shadow-sm ring-1 ring-chart-2/20 sm:p-6"
		>
			<span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-chart-2/12 text-chart-2">
				<TrendingUp className="size-6" />
			</span>
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<span className="font-semibold text-[11px] text-chart-2 uppercase tracking-[0.14em]">
					{t("eyebrow")}
				</span>
				<p className="flex flex-wrap items-baseline gap-x-2">
					<span className="font-heading font-semibold text-3xl tabular-nums tracking-tight">
						{formatInt(coupons)}
					</span>
					<span className="text-muted-foreground">{t("unit")}</span>
				</p>
				<p className="text-sm">
					{formatLongDate(today)} · {storeName}
				</p>
				<p className="text-muted-foreground text-xs">{t("note")}</p>
			</div>
			{canInsert ? (
				<Button
					onClick={onInsert}
					disabled={disabled}
					className="@3xl/main:w-auto w-full bg-chart-2 text-white hover:bg-chart-2/85"
					size="lg"
				>
					<Plus />
					{t("insert")}
				</Button>
			) : null}
		</section>
	);
}
