"use client";

import { type ReactNode, useEffect } from "react";
import type { NavCrumb } from "@/config/navigation";
import { setPageCrumbs } from "@/features/shell/breadcrumb-store";

/**
 * Title of a screen. The breadcrumb lives in the shell header: `crumbs` and
 * `current` (e.g. the store being edited) are published to it.
 */
export function PageHeader({
	title,
	description,
	eyebrow,
	actions,
	crumbs,
	current,
}: {
	title: string;
	description?: string;
	/** Small uppercase line above the title ("PREFERÊNCIAS DA OPERAÇÃO"). */
	eyebrow?: string;
	actions?: ReactNode;
	crumbs?: NavCrumb[];
	current?: string;
}) {
	const crumbsKey = JSON.stringify(crumbs ?? null);
	useEffect(() => {
		setPageCrumbs({
			items: JSON.parse(crumbsKey) ?? undefined,
			current,
		});
		return () => setPageCrumbs(null);
	}, [crumbsKey, current]);

	return (
		<section className="flex min-w-0 @3xl/main:flex-row flex-col @3xl/main:items-end @3xl/main:justify-between gap-4">
			<div className="min-w-0">
				{eyebrow ? (
					<p className="mb-1 font-semibold text-[11px] text-primary uppercase tracking-[0.16em]">
						{eyebrow}
					</p>
				) : null}
				<h1 className="font-heading font-semibold text-2xl tracking-tight sm:text-3xl">
					{title}
				</h1>
				{description ? (
					<p className="mt-1 text-muted-foreground text-sm sm:text-base">
						{description}
					</p>
				) : null}
			</div>
			{actions ? (
				<div className="flex flex-wrap items-center gap-2.5">{actions}</div>
			) : null}
		</section>
	);
}
