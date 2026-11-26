"use client";

import { useTranslations } from "next-intl";
import type { JourneyChoice } from "../types";
import { KioskButton } from "./kiosk-screen";

/** "GOSTARIA DE RECEBER AS OFERTAS DIÁRIAS EM PRIMEIRA MÃO?" + SIM / NÃO / JÁ SOU CADASTRADO. */
export function QuestionStep({
	busy,
	choice,
	onChoose,
}: {
	busy: boolean;
	choice: JourneyChoice | null;
	onChoose: (choice: JourneyChoice) => void;
}) {
	const t = useTranslations("KioskStation.runtime");
	const label = (value: JourneyChoice, text: string) =>
		busy && choice === value ? t("busy") : text;
	return (
		<div className="flex size-full flex-col items-center justify-center gap-[5cqh] px-[4cqh] text-center">
			<h1 className="font-black text-[4.4cqh] uppercase leading-[1.08] tracking-tight">
				{t("question")}
			</h1>
			<div className="flex w-full flex-col items-center gap-[2.2cqh]">
				<KioskButton
					disabled={busy}
					onClick={() => onChoose("yes")}
					className="min-h-[10cqh] text-[3.4cqh]"
				>
					{label("yes", t("yes"))}
				</KioskButton>
				<KioskButton
					disabled={busy}
					onClick={() => onChoose("no")}
					className="min-h-[10cqh] text-[3.4cqh]"
				>
					{label("no", t("no"))}
				</KioskButton>
				<KioskButton
					disabled={busy}
					onClick={() => onChoose("registered")}
					className="min-h-[10cqh] text-[3cqh]"
				>
					{label("registered", t("registered"))}
				</KioskButton>
			</div>
		</div>
	);
}
