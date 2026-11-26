import { cn } from "@offer-hub/ui/lib/utils";
import type * as React from "react";

/** Read-only fields of a record (detail screens): label above, value below. */
export function DescriptionList({
	className,
	...props
}: React.ComponentProps<"dl">) {
	return (
		<dl
			className={cn(
				"grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3",
				className,
			)}
			{...props}
		/>
	);
}

export function DescriptionItem({
	label,
	children,
	className,
}: {
	label: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("min-w-0", className)}>
			<dt className="text-muted-foreground text-xs">{label}</dt>
			<dd className="mt-1 break-words font-medium text-sm">
				{children ?? "—"}
			</dd>
		</div>
	);
}
