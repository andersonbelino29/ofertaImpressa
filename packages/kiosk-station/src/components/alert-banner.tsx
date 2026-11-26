"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";

/** Sync errors on top of the Totem screen (dismissable, never blocking). */
export function AlertBanner({
	message,
	onDismiss,
}: {
	message: string | null;
	onDismiss: () => void;
}) {
	const t = useTranslations("KioskStation.alerts");
	if (!message) return null;
	return (
		<div
			role="alert"
			className="absolute inset-x-[2cqh] top-[2cqh] z-30 flex items-start gap-[1.5cqh] rounded-[1.6cqh] border border-[#f2d9cf] bg-[#fff0ed] px-[2cqh] py-[1.6cqh] text-left font-bold text-[#a12e20] text-[1.8cqh] leading-snug shadow-xl"
		>
			<span className="flex-1">{message}</span>
			<button
				type="button"
				onClick={onDismiss}
				aria-label={t("dismiss")}
				className="grid size-[4cqh] shrink-0 place-items-center rounded-full hover:bg-[#a12e20]/10"
			>
				<X className="size-[2.4cqh]" />
			</button>
		</div>
	);
}
