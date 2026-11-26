import { cn } from "@offer-hub/ui/lib/utils";
import type { ReactNode } from "react";

export const formFieldLabelClass =
	"font-normal text-muted-foreground text-sm normal-case tracking-normal";

export const formChoiceLabelClass =
	"normal-case font-normal text-foreground text-sm tracking-normal";

export function FormSectionTitle({
	title,
	aside,
	className,
}: {
	title: ReactNode;
	aside?: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3",
				className,
			)}
		>
			<h2 className="font-heading font-semibold text-sm">{title}</h2>
			{aside}
		</div>
	);
}
