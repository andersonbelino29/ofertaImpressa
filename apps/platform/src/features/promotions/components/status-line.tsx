import { cn } from "@offer-hub/ui/lib/utils";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";

import type { ImportStatus } from "../model/import-status";

export type StatusTone = ImportStatus["tone"];

const TONE = {
	progress: {
		icon: Loader2,
		className: "bg-primary/10 text-primary",
		spin: true,
	},
	success: {
		icon: CheckCircle2,
		className: "bg-primary/10 text-primary",
		spin: false,
	},
	warning: {
		icon: AlertTriangle,
		className: "bg-chart-3/15 text-foreground",
		spin: false,
	},
	error: {
		icon: XCircle,
		className: "bg-destructive/10 text-destructive",
		spin: false,
	},
} as const;

/** The MVP's status notice (green box) under the actions. */
export function StatusLine({
	tone,
	children,
}: {
	tone: StatusTone;
	children: string;
}) {
	const { icon: Icon, className, spin } = TONE[tone];
	return (
		<p
			role="status"
			className={cn(
				"flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
				className,
			)}
		>
			<Icon className={cn("mt-0.5 size-4 shrink-0", spin && "animate-spin")} />
			<span className="min-w-0">{children}</span>
		</p>
	);
}
