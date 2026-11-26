"use client";

import { Spinner } from "@offer-hub/ui/components/spinner";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

export type ProcessingKind = "publishing" | "normalizing" | "report" | "sysmo";

const NO_LOG: readonly string[] = [];

/** Full-screen blur while the API works (publish, AI normalization, PDF, Sysmo). */
export function ProcessingOverlay({
	kind,
	log = NO_LOG,
}: {
	kind: ProcessingKind | null;
	/** Latest steps, shown while Sysmo reports what it is doing. */
	log?: readonly string[];
}) {
	const t = useTranslations("Promotions.processing");
	const end = useRef<HTMLLIElement>(null);
	const latest = log.at(-1);
	useEffect(() => {
		if (!latest) return;
		end.current?.scrollIntoView({ block: "nearest" });
	}, [latest]);
	if (!kind) return null;
	return (
		<div
			role="alertdialog"
			aria-modal="true"
			aria-labelledby="processing-title"
			aria-describedby="processing-message"
			className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm"
		>
			<div
				className={`flex w-full flex-col items-center gap-3 rounded-xl bg-card p-6 text-center shadow-lg ring-1 ring-foreground/10 ${log.length > 0 ? "max-w-md" : "max-w-sm"}`}
			>
				<span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
					<Spinner className="size-6" />
				</span>
				<h2 id="processing-title" className="font-heading text-lg">
					{t("title")}
				</h2>
				<p id="processing-message" className="text-muted-foreground text-sm">
					{t(kind)}
				</p>
				{log.length > 0 ? (
					<ol className="max-h-40 w-full space-y-1 overflow-y-auto rounded-lg bg-muted/60 p-3 text-left font-mono text-xs leading-5">
						{log.map((line, index) => (
							<li
								key={`${index}-${line}`}
								ref={index === log.length - 1 ? end : undefined}
								aria-live={index === log.length - 1 ? "polite" : undefined}
							>
								{line}
							</li>
						))}
					</ol>
				) : null}
			</div>
		</div>
	);
}
