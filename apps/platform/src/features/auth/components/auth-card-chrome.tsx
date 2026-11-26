"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { AlertCircle, Check } from "lucide-react";
import type { ReactNode } from "react";

/** Badge, title and description at the top of an auth card. */
export function AuthCardHeader({
	badge,
	title,
	description,
	className,
}: {
	badge?: string;
	title: ReactNode;
	description?: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("mb-6 space-y-2", className)}>
			{badge ? (
				<span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 font-bold text-[11px] text-primary uppercase tracking-[0.12em]">
					{badge}
				</span>
			) : null}
			<h1 className="font-heading font-semibold text-2xl text-foreground tracking-tight sm:text-[1.75rem]">
				{title}
			</h1>
			{description ? (
				<p className="text-muted-foreground text-sm leading-relaxed">
					{description}
				</p>
			) : null}
		</div>
	);
}

/** Error box of an auth form (wrong password, duplicated e-mail…). */
export function AuthAlert({ children }: { children: ReactNode }) {
	return (
		<div
			role="alert"
			className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 font-medium text-destructive text-sm"
		>
			<AlertCircle className="mt-0.5 size-4 shrink-0" />
			<span>{children}</span>
		</div>
	);
}

/** ✓ circle + title + text: e-mail sent, password changed. */
export function AuthSuccess({
	title,
	children,
	actions,
}: {
	title: string;
	children?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<div className="flex flex-col items-center gap-4 py-2 text-center">
			<span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-primary/5">
				<Check className="size-7" strokeWidth={2.5} />
			</span>
			<h1 className="font-heading font-semibold text-2xl tracking-tight">
				{title}
			</h1>
			{children ? (
				<div className="space-y-1 text-muted-foreground text-sm">
					{children}
				</div>
			) : null}
			{actions ? <div className="w-full pt-2">{actions}</div> : null}
		</div>
	);
}
