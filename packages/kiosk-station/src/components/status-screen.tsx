"use client";

import { AlertTriangle, Loader2, PackageOpen } from "lucide-react";
import type { ReactNode } from "react";
import { KioskButton } from "./kiosk-screen";

/** Loading, unavailable and "no offers" states, inside the Totem frame. */
export function StatusScreen({
	kind,
	title,
	description,
	action,
}: {
	kind: "loading" | "error" | "empty";
	title: string;
	description?: string | null;
	action?: { label: string; onClick: () => void };
}) {
	const icon: Record<typeof kind, ReactNode> = {
		loading: <Loader2 className="size-[7cqh] animate-spin" />,
		error: <AlertTriangle className="size-[7cqh]" />,
		empty: <PackageOpen className="size-[7cqh]" />,
	};
	return (
		<div
			role={kind === "loading" ? "status" : undefined}
			className="flex size-full flex-col items-center justify-center gap-[2.5cqh] px-[5cqh] text-center"
		>
			<span className="grid size-[13cqh] place-items-center rounded-full bg-white/15 text-[var(--kiosk-ink)] ring-[0.3cqh] ring-current/20">
				{icon[kind]}
			</span>
			<h1 className="font-black text-[4cqh] uppercase leading-tight">
				{title}
			</h1>
			{description ? (
				<p className="max-w-[90%] font-semibold text-[2.1cqh] text-[var(--kiosk-muted)]">
					{description}
				</p>
			) : null}
			{action ? (
				<KioskButton onClick={action.onClick} className="mt-[1cqh] w-[70%]">
					{action.label}
				</KioskButton>
			) : null}
		</div>
	);
}
