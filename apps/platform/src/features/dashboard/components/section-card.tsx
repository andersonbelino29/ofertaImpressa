"use client";

import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@offer-hub/ui/components/tooltip";
import { cn } from "@offer-hub/ui/lib/utils";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

/** ⓘ next to a title: the explanation of the number (hover or focus). */
export function InfoTip({ text, label }: { text: string; label?: string }) {
	return (
		<TooltipProvider delayDuration={150}>
			<Tooltip>
				<TooltipTrigger asChild>
					<button
						type="button"
						aria-label={label ?? text}
						className="inline-flex size-5 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
					>
						<Info className="size-3.5" />
					</button>
				</TooltipTrigger>
				<TooltipContent className="max-w-72 text-pretty leading-relaxed">
					{text}
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}

/** Card of the dashboard body: title (+ ⓘ), optional action, content. */
export function SectionCard({
	title,
	info,
	icon,
	action,
	children,
	className,
	id,
}: {
	title: string;
	info?: string;
	icon?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	id?: string;
}) {
	return (
		<section
			id={id}
			aria-label={title}
			className={cn(
				"flex min-w-0 scroll-mt-24 flex-col gap-4 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-5",
				className,
			)}
		>
			<header className="flex min-w-0 items-start justify-between gap-3">
				<div className="flex min-w-0 items-center gap-1.5">
					{icon}
					<h2 className="truncate font-heading font-semibold text-base tracking-tight">
						{title}
					</h2>
					{info ? <InfoTip text={info} label={`Sobre: ${title}`} /> : null}
				</div>
				{action ? <div className="shrink-0">{action}</div> : null}
			</header>
			{children}
		</section>
	);
}

/** Small series key: colored dot + label. */
export function LegendDot({ color, label }: { color: string; label: string }) {
	return (
		<span className="inline-flex items-center gap-1.5 text-muted-foreground text-xs">
			<span
				aria-hidden
				className="size-2 rounded-full"
				style={{ background: color }}
			/>
			{label}
		</span>
	);
}
