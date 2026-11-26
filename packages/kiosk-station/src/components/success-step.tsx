"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

/** PRONTO! Suas ofertas estão sendo impressas. Boas compras! */
export function SuccessStep() {
	const t = useTranslations("KioskStation.runtime");
	return (
		<div
			role="status"
			className="flex size-full flex-col items-center justify-center gap-[2.6cqh] px-[4cqh] text-center"
		>
			<span className="zoom-in-50 grid size-[16cqh] animate-in place-items-center rounded-full bg-[var(--kiosk-button)] text-[var(--kiosk-button-ink)] shadow-2xl duration-500">
				<Check className="size-[9cqh]" strokeWidth={3.5} />
			</span>
			<h1 className="font-black text-[6cqh] uppercase leading-none tracking-tight">
				{t("successTitle")}
			</h1>
			<p className="font-semibold text-[2.6cqh] text-[var(--kiosk-muted)]">
				{t("successMessage")}
			</p>
			<p className="font-black text-[3.2cqh]">{t("successFooter")}</p>
		</div>
	);
}
