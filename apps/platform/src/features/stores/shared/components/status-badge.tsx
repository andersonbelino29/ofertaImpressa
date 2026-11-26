import { cn } from "@offer-hub/ui/lib/utils";
import type { RecordStatus } from "../model/types";

/** `Ativa` / `Inativa` pill with a dot (labels come from the caller's namespace). */
export function StatusBadge({
	status,
	label,
}: {
	status: RecordStatus;
	label: string;
}) {
	return (
		<span
			className={cn(
				"inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 font-medium text-xs",
				status === "active"
					? "bg-primary/10 text-primary"
					: "bg-muted text-muted-foreground",
			)}
		>
			<span
				className={cn(
					"size-1.5 rounded-full",
					status === "active" ? "bg-primary" : "bg-muted-foreground/60",
				)}
			/>
			{label}
		</span>
	);
}
