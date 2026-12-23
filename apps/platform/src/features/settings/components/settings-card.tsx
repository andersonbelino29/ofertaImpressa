import { cn } from "@offer-hub/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** The card every Configurações block uses. */
export function SettingsCard({
	title,
	description,
	icon: Icon,
	badge,
	action,
	children,
	className,
	id,
}: {
	title: string;
	description?: ReactNode;
	icon?: LucideIcon;
	badge?: ReactNode;
	action?: ReactNode;
	children?: ReactNode;
	className?: string;
	id?: string;
}) {
	return (
		<section
			id={id}
			aria-label={title}
			className={cn(
				"flex min-w-0 flex-col gap-5 rounded-xl bg-card p-5 text-card-foreground shadow-sm ring-1 ring-foreground/10 sm:p-6",
				className,
			)}
		>
			<header className="flex items-start justify-between gap-3">
				<div className="flex min-w-0 items-start gap-3">
					{Icon ? (
						<span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
							<Icon className="size-4" />
						</span>
					) : null}
					<div className="min-w-0 space-y-1">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="font-heading font-semibold text-base leading-tight">
								{title}
							</h2>
							{badge}
						</div>
						{description ? (
							<p className="text-muted-foreground text-sm leading-relaxed">
								{description}
							</p>
						) : null}
					</div>
				</div>
				{action ? <div className="shrink-0">{action}</div> : null}
			</header>
			{children}
		</section>
	);
}

/** Pill next to a card title ("Chave configurada", "Conta atual"). */
export function StatusPill({
	tone = "muted",
	children,
}: {
	tone?: "success" | "warning" | "muted" | "destructive";
	children: ReactNode;
}) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold text-xs",
				tone === "success" && "bg-primary/10 text-primary",
				tone === "warning" && "bg-chart-4/15 text-foreground",
				tone === "muted" && "bg-muted text-muted-foreground",
				tone === "destructive" && "bg-destructive/10 text-destructive",
			)}
		>
			<span
				className={cn(
					"size-1.5 rounded-full",
					tone === "success" && "bg-primary",
					tone === "warning" && "bg-chart-4",
					tone === "muted" && "bg-muted-foreground/60",
					tone === "destructive" && "bg-destructive",
				)}
			/>
			{children}
		</span>
	);
}
