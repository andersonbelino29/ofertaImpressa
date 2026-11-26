"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import {
	ChevronRight,
	Clock,
	Lightbulb,
	type LucideIcon,
	MonitorSmartphone,
	Tag,
	TrendingUp,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
	type InsightIcon,
	type InsightTone,
	insightView,
} from "../model/insights";
import type { Insight } from "../model/types";
import { SectionCard } from "./section-card";

const ICONS: Record<InsightIcon, LucideIcon> = {
	tag: Tag,
	kiosk: MonitorSmartphone,
	clock: Clock,
	trend: TrendingUp,
};

const TONES: Record<InsightTone, string> = {
	amber: "bg-chart-4/12 text-chart-4",
	blue: "bg-chart-2/12 text-chart-2",
	purple: "bg-chart-3/12 text-chart-3",
	green: "bg-chart-1/12 text-chart-1",
};

function InsightLink({
	href,
	className,
	children,
}: {
	href: string;
	className: string;
	children: React.ReactNode;
}) {
	if (href.startsWith("#"))
		return (
			<a href={href} className={className}>
				{children}
			</a>
		);
	return (
		<Link href={href} className={className}>
			{children}
		</Link>
	);
}

/** Up to 4 recommended actions, each one a link. */
export function InsightsCard({ insights }: { insights: Insight[] }) {
	const t = useTranslations("Dashboard.insights");
	return (
		<SectionCard
			id="insights"
			title={t("title")}
			icon={<Lightbulb className="size-4 text-chart-4" />}
		>
			{insights.length === 0 ? (
				<div className="flex flex-col items-start gap-1">
					<p className="font-medium text-sm">{t("emptyTitle")}</p>
					<p className="text-muted-foreground text-sm">{t("emptyText")}</p>
					<Link
						href="/kiosks"
						className="mt-1 font-medium text-primary text-sm hover:underline"
					>
						{t("emptyAction")}
					</Link>
				</div>
			) : (
				<ul className="-mx-2 flex flex-col">
					{insights.map((insight) => {
						const view = insightView(insight);
						const Icon = ICONS[view.icon];
						return (
							<li key={view.key}>
								<InsightLink
									href={view.href}
									className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/70"
								>
									<span
										className={cn(
											"flex size-8 shrink-0 items-center justify-center rounded-lg",
											TONES[view.tone],
										)}
									>
										<Icon className="size-4" />
									</span>
									<span className="flex min-w-0 flex-1 flex-col">
										<span className="truncate font-medium text-sm">
											{view.title}
										</span>
										<span className="text-muted-foreground text-xs">
											{view.body}
										</span>
									</span>
									<ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
								</InsightLink>
							</li>
						);
					})}
				</ul>
			)}
		</SectionCard>
	);
}
