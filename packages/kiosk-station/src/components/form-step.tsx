"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { canSubmitForm, maskWhatsapp } from "../model/masks";
import { KioskButton } from "./kiosk-screen";
import { NumericKeypad, OnScreenKeyboard } from "./on-screen-keyboard";

function TouchField({
	id,
	label,
	value,
	placeholder,
	active,
	onOpen,
}: {
	id: string;
	label: string;
	value: string;
	placeholder: string;
	active: boolean;
	onOpen: () => void;
}) {
	return (
		<div className="flex flex-col gap-[0.8cqh] text-left">
			<label htmlFor={id} className="font-extrabold text-[2cqh]">
				{label}
			</label>
			<input
				id={id}
				readOnly
				inputMode="none"
				value={value}
				placeholder={placeholder}
				onClick={onOpen}
				onFocus={onOpen}
				className={cn(
					"h-[7cqh] w-full cursor-pointer rounded-[1.4cqh] border-[0.3cqh] bg-white px-[2cqh] font-bold text-[#13231e] text-[2.6cqh] outline-none placeholder:text-[#13231e]/40",
					active ? "border-[var(--kiosk-button)]" : "border-transparent",
				)}
			/>
		</div>
	);
}

/** RECEBA NOSSAS OFERTAS: name (QWERTY), WhatsApp (keypad) and consent. */
export function FormStep({
	name,
	phone,
	consent,
	busy,
	submitLabel,
	onName,
	onPhone,
	onToggleConsent,
	onBack,
	onSubmit,
}: {
	name: string;
	phone: string;
	consent: boolean;
	busy: boolean;
	submitLabel: string;
	onName: (name: string) => void;
	onPhone: (digits: string) => void;
	onToggleConsent: () => void;
	onBack: () => void;
	onSubmit: () => void;
}) {
	const t = useTranslations("KioskStation.runtime");
	const [keyboard, setKeyboard] = useState<"name" | "phone" | null>(null);
	const ready = canSubmitForm({ name, phone, consent });
	return (
		<div className="relative flex size-full flex-col px-[4cqh] pt-[3cqh] pb-[4cqh]">
			<button
				type="button"
				onClick={onBack}
				disabled={busy}
				className="self-start rounded-[1.2cqh] px-[1.6cqh] py-[1cqh] font-black text-[1.9cqh] ring-[0.25cqh] ring-current/40 disabled:opacity-50"
			>
				{t("back")}
			</button>
			<div className="flex flex-1 flex-col justify-center gap-[2.6cqh]">
				<h1 className="text-center font-black text-[4.6cqh] uppercase leading-tight tracking-tight">
					{t("formTitle")}
				</h1>
				<TouchField
					id="kiosk-name"
					label={t("nameLabel")}
					value={name}
					placeholder={t("namePlaceholder")}
					active={keyboard === "name"}
					onOpen={() => setKeyboard("name")}
				/>
				<TouchField
					id="kiosk-whatsapp"
					label={t("phoneLabel")}
					value={maskWhatsapp(phone)}
					placeholder={t("phonePlaceholder")}
					active={keyboard === "phone"}
					onOpen={() => setKeyboard("phone")}
				/>
				<label className="flex cursor-pointer items-start gap-[1.6cqh] text-left font-semibold text-[2cqh] leading-snug">
					<input
						type="checkbox"
						checked={consent}
						onChange={onToggleConsent}
						className="peer sr-only"
					/>
					<span
						aria-hidden
						className={cn(
							"mt-[0.2cqh] grid size-[4cqh] shrink-0 place-items-center rounded-[0.8cqh] border-[0.3cqh] border-current bg-white/10 peer-focus-visible:ring-[0.5cqh] peer-focus-visible:ring-white/70",
							consent &&
								"border-[var(--kiosk-button)] bg-[var(--kiosk-button)] text-[var(--kiosk-button-ink)]",
						)}
					>
						{consent ? (
							<Check className="size-[2.8cqh]" strokeWidth={3.5} />
						) : null}
					</span>
					{t("consent")}
				</label>
				<KioskButton
					className="mt-[1cqh] w-full"
					disabled={!ready || busy}
					onClick={onSubmit}
				>
					{busy ? t("busy") : submitLabel}
				</KioskButton>
			</div>
			{keyboard === "name" ? (
				<OnScreenKeyboard
					value={name}
					onChange={onName}
					onClose={() => setKeyboard(null)}
				/>
			) : null}
			{keyboard === "phone" ? (
				<NumericKeypad
					value={phone}
					onChange={onPhone}
					onClose={() => setKeyboard(null)}
				/>
			) : null}
		</div>
	);
}
