"use client";

import type { ReactNode } from "react";
import { type MetricCard, MetricCards } from "@/features/shell/metric-cards";
import { PageHeader } from "@/features/shell/page-header";

export function ListScreen({
	title,
	description,
	current,
	actions,
	metrics,
	children,
	footer,
}: {
	title: string;
	description?: string;
	current?: string;
	actions?: ReactNode;
	metrics?: MetricCard[];
	children: ReactNode;
	footer?: ReactNode;
}) {
	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				title={title}
				description={description}
				current={current}
				actions={actions}
			/>
			{metrics && metrics.length > 0 ? <MetricCards items={metrics} /> : null}
			{children}
			{footer}
		</div>
	);
}
