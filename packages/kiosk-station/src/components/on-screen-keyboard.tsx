"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { Delete, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
	canConfirmName,
	canConfirmPhone,
	KEYPAD,
	LETTER_ROWS,
} from "../model/keyboard";
import {
	appendDigit,
	appendNameChar,
	backspace,
	maskWhatsapp,
} from "../model/masks";

function Key({
	children,
	onPress,
	disabled,
	className,
	label,
}: {
	children: ReactNode;
	onPress: () => void;
	disabled?: boolean;
	className?: string;
	label?: string;
}) {
	return (
		<button
			type="button"
			aria-label={label}
			disabled={disabled}
			onClick={onPress}
			className={cn(
				"flex min-h-[5.6cqh] select-none items-center justify-center rounded-[1cqh] bg-white font-black text-[#13231e] text-[2.3cqh] shadow-sm ring-1 ring-black/10 transition active:scale-95 active:bg-[#e8f8ee] disabled:opacity-40",
				className,
			)}
		>
			{children}
		</button>
	);
}

function Panel({
	heading,
	display,
	placeholder,
	onClose,
	children,
}: {
	heading: string;
	display: string;
	placeholder: string;
	onClose: () => void;
	children: ReactNode;
}) {
	const t = useTranslations("KioskStation.runtime");
	return (
		<div
			role="dialog"
			aria-label={heading}
			className="slide-in-from-bottom absolute inset-x-0 bottom-0 z-20 animate-in rounded-t-[2.4cqh] border-[var(--kiosk-button)] border-t-[0.7cqh] bg-[#f2f6f3] px-[1.6cqh] pt-[1.6cqh] pb-[2cqh] text-[#13231e] shadow-[0_-2cqh_5cqh_rgba(0,0,0,0.3)] duration-200"
		>
			<div className="mb-[1.2cqh] flex items-center justify-between gap-[1cqh]">
				<p className="font-black text-[1.8cqh] tracking-wide">{heading}</p>
				<button
					type="button"
					onClick={onClose}
					aria-label={t("closeKeyboard")}
					className="grid size-[4.4cqh] place-items-center rounded-full bg-white ring-1 ring-black/10"
				>
					<X className="size-[2.4cqh]" />
				</button>
			</div>
			<output
				className={cn(
					"mb-[1.4cqh] block min-h-[6cqh] truncate rounded-[1.2cqh] bg-white px-[2cqh] py-[1.2cqh] font-black text-[3cqh] ring-1 ring-black/10",
					!display && "text-[#13231e]/40",
				)}
			>
				{display || placeholder}
			</output>
			{children}
		</div>
	);
}

/** QWERTY with Ç, ESPAÇO, APAGAR and OK (enabled with ≥ 3 letters). */
export function OnScreenKeyboard({
	value,
	onChange,
	onClose,
}: {
	value: string;
	onChange: (value: string) => void;
	onClose: () => void;
}) {
	const t = useTranslations("KioskStation.runtime");
	return (
		<Panel
			heading={t("typeName")}
			display={value}
			placeholder={t("namePlaceholder")}
			onClose={onClose}
		>
			<div className="flex flex-col gap-[0.9cqh]">
				{LETTER_ROWS.map((row) => (
					<div key={row.join("")} className="flex justify-center gap-[0.7cqh]">
						{row.map((letter) => (
							<Key
								key={letter}
								className="w-[9%] flex-none"
								onPress={() => onChange(appendNameChar(value, letter))}
							>
								{letter}
							</Key>
						))}
					</div>
				))}
				<div className="flex gap-[0.7cqh]">
					<Key
						className="flex-[3]"
						onPress={() => onChange(appendNameChar(value, " "))}
					>
						{t("space")}
					</Key>
					<Key
						className="flex-[1.4] gap-[0.6cqh] text-[1.9cqh]"
						onPress={() => onChange(backspace(value))}
					>
						<Delete className="size-[2.4cqh]" />
						{t("delete")}
					</Key>
					<Key
						className="flex-1 bg-[var(--kiosk-button)] text-[var(--kiosk-button-ink)]"
						disabled={!canConfirmName(value)}
						onPress={onClose}
					>
						{t("ok")}
					</Key>
				</div>
			</div>
		</Panel>
	);
}

/** 1–9, APAGAR, 0, OK (enabled with 11 digits); shows the masked number. */
export function NumericKeypad({
	value,
	onChange,
	onClose,
}: {
	value: string;
	onChange: (digits: string) => void;
	onClose: () => void;
}) {
	const t = useTranslations("KioskStation.runtime");
	return (
		<Panel
			heading={t("typePhone")}
			display={maskWhatsapp(value)}
			placeholder={t("phoneEmpty")}
			onClose={onClose}
		>
			<div className="grid grid-cols-3 gap-[0.9cqh]">
				{KEYPAD.map((key) => {
					if (key === "backspace")
						return (
							<Key
								key={key}
								className="min-h-[7cqh] gap-[0.6cqh] text-[1.9cqh]"
								onPress={() => onChange(backspace(value))}
							>
								<Delete className="size-[2.4cqh]" />
								{t("delete")}
							</Key>
						);
					if (key === "ok")
						return (
							<Key
								key={key}
								className="min-h-[7cqh] bg-[var(--kiosk-button)] text-[var(--kiosk-button-ink)]"
								disabled={!canConfirmPhone(value)}
								onPress={onClose}
							>
								{t("ok")}
							</Key>
						);
					return (
						<Key
							key={key}
							className="min-h-[7cqh] text-[3.2cqh]"
							onPress={() => onChange(appendDigit(value, key))}
						>
							{key}
						</Key>
					);
				})}
			</div>
		</Panel>
	);
}
