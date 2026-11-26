import { cn } from "@offer-hub/ui/lib/utils";
import type { ReactNode } from "react";

export function Panel({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<section
			className={cn(
				"min-w-0 rounded-xl bg-card p-4 shadow-sm ring-1 ring-foreground/10 sm:p-6",
				className,
			)}
		>
			{children}
		</section>
	);
}

export function Required() {
	return (
		<span aria-hidden className="text-destructive">
			*
		</span>
	);
}
