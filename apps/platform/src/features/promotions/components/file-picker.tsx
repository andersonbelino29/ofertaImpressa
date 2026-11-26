"use client";

import { buttonVariants } from "@offer-hub/ui/components/button";
import { cn } from "@offer-hub/ui/lib/utils";
import type { LucideIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

/** Big drop-zone style card with a file input behind a button-like label. */
export function FilePicker({
	icon: Icon,
	label,
	hint,
	accept,
	disabled,
	onFile,
	children,
}: {
	icon: LucideIcon;
	label: string;
	hint: string;
	accept: string;
	disabled?: boolean;
	onFile: (file: File) => void;
	children?: ReactNode;
}) {
	const id = useId();
	return (
		<div className="flex min-w-0 flex-col items-center gap-3 rounded-xl border-2 border-primary/30 border-dashed bg-primary/[0.03] p-6 text-center sm:p-10">
			<span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
				<Icon className="size-6" />
			</span>
			<label
				htmlFor={id}
				className={cn(
					buttonVariants(),
					"cursor-pointer",
					disabled && "pointer-events-none opacity-50",
				)}
			>
				{label}
			</label>
			<input
				id={id}
				type="file"
				accept={accept}
				disabled={disabled}
				className="sr-only"
				onChange={(event) => {
					const file = event.target.files?.[0];
					event.target.value = "";
					if (file) onFile(file);
				}}
			/>
			<p className="text-muted-foreground text-xs">{hint}</p>
			{children}
		</div>
	);
}
