"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import {
	type KioskLayoutLook,
	type KioskTheme,
	kioskTheme,
} from "../model/theme";
import { DefaultStationLogo } from "./default-station-logo";

/**
 * The Totem screen: always vertical 9:16, sized by its parent. Everything
 * inside scales with the screen height (container query units `cqh`), so the
 * same markup works as a full-screen station, a simulation iframe and the
 * small preview of the layout editor.
 */
export function KioskFrame({
	theme,
	children,
	className,
	bezel = true,
}: {
	theme: KioskTheme;
	children: ReactNode;
	className?: string;
	/** Dark device border (off on the full-screen station). */
	bezel?: boolean;
}) {
	return (
		<div
			data-slot="kiosk-frame"
			className={cn(
				"relative aspect-[9/16] overflow-hidden",
				bezel && "rounded-[3cqh] shadow-2xl",
				className,
			)}
			style={
				{
					containerType: "size",
					background: theme.background,
					color: theme.ink,
					border: bezel ? `1.3cqh solid ${theme.frame}` : undefined,
					"--kiosk-ink": theme.ink,
					"--kiosk-muted": theme.muted,
					"--kiosk-button": theme.button,
					"--kiosk-button-ink": theme.buttonInk,
				} as CSSProperties
			}
		>
			<div className="flex size-full flex-col">{children}</div>
		</div>
	);
}

/** Store logo (layout → store) on a white card, or the OfertaHub logo. */
export function KioskLogo({
	logoUrl,
	alt,
	Logo = DefaultStationLogo,
}: {
	logoUrl: string | null;
	alt: string;
	Logo?: ComponentType<{ className?: string }>;
}) {
	return (
		<div className="mx-auto flex h-[12cqh] w-[62%] items-center justify-center rounded-[2cqh] bg-white px-[3cqh] py-[1.5cqh] shadow-lg">
			{logoUrl ? (
				<img
					src={logoUrl}
					alt={alt}
					className="max-h-full max-w-full object-contain"
				/>
			) : (
				<Logo className="text-[#13231e] text-[3.2cqh] [&_svg]:size-[5cqh]" />
			)}
		</div>
	);
}

/** Big touch button in the secondary color with auto-contrast text. */
export function KioskButton({
	children,
	onClick,
	disabled,
	variant = "solid",
	className,
	type = "button",
}: {
	children: ReactNode;
	onClick?: () => void;
	disabled?: boolean;
	variant?: "solid" | "outline";
	className?: string;
	type?: "button" | "submit";
}) {
	return (
		<button
			type={type}
			onClick={onClick}
			disabled={disabled}
			className={cn(
				"flex min-h-[8cqh] w-[88%] select-none items-center justify-center rounded-[2cqh] px-[3cqh] text-center font-black text-[2.6cqh] uppercase leading-tight tracking-wide shadow-lg outline-none transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
				"focus-visible:ring-[0.6cqh] focus-visible:ring-white/70",
				variant === "solid"
					? "bg-[var(--kiosk-button)] text-[var(--kiosk-button-ink)]"
					: "border-[0.35cqh] border-[var(--kiosk-button)] bg-transparent text-[var(--kiosk-ink)]",
				className,
			)}
		>
			{children}
		</button>
	);
}

/**
 * HOME step: logo, title, message, the main button and the offers counter.
 * The layout editor preview renders exactly this component.
 */
export function KioskHome({
	layout,
	storeName,
	counter,
	footer,
	busy = false,
	busyLabel,
	disabled = false,
	onStart,
	caption,
	Logo,
}: {
	layout: KioskLayoutLook;
	storeName: string;
	/** "2 ofertas • 15 itens" (already translated). */
	counter?: string | null;
	/** "<loja> • Totem <code>" (already translated). */
	footer?: string | null;
	busy?: boolean;
	busyLabel?: string;
	disabled?: boolean;
	onStart?: () => void;
	/** Small line under the counter (e.g. "Prévia visual do layout salvo"). */
	caption?: string;
	Logo?: ComponentType<{ className?: string }>;
}) {
	return (
		<div className="flex size-full flex-col items-center px-[4cqh] pt-[6cqh] pb-[3cqh] text-center">
			<KioskLogo logoUrl={layout.logoUrl} alt={storeName} Logo={Logo} />
			<div className="flex w-full flex-1 flex-col items-center justify-center gap-[2.4cqh]">
				<h1 className="max-w-full break-words font-black text-[5.6cqh] uppercase leading-[1.02] tracking-tight">
					{layout.title}
				</h1>
				{layout.message ? (
					<p className="max-w-[92%] font-semibold text-[2.3cqh] text-[var(--kiosk-muted)] leading-snug">
						{layout.message}
					</p>
				) : null}
				<KioskButton
					onClick={onStart}
					disabled={disabled || busy}
					className="mt-[2cqh] min-h-[10cqh] text-[3cqh]"
				>
					{busy && busyLabel ? busyLabel : layout.buttonLabel}
				</KioskButton>
				{counter ? (
					<p className="font-bold text-[1.9cqh] text-[var(--kiosk-muted)]">
						{counter}
					</p>
				) : null}
			</div>
			{caption ? (
				<p className="font-semibold text-[1.4cqh] text-[var(--kiosk-muted)]">
					{caption}
				</p>
			) : null}
			{footer ? (
				<p className="mt-[1cqh] font-semibold text-[1.3cqh] text-[var(--kiosk-muted)] opacity-80">
					{footer}
				</p>
			) : null}
		</div>
	);
}

/** Theme of a layout (re-exported for callers that only render the frame). */
export { kioskTheme };
