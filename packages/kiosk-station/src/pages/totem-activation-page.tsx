"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import { Loader2, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentType, FormEvent } from "react";
import { useEffect, useState } from "react";
import { ApiError } from "../api/api-error";
import { createStationApi } from "../api/station-api";
import { DefaultStationLogo } from "../components/default-station-logo";
import {
	createCredentials,
	readCredentials,
	writeCredentials,
} from "../model/credentials";
import { isTestEnv } from "../model/env";

const defaultGoKiosk = () => {
	if (isTestEnv()) return;
	if (typeof location !== "undefined") location.assign("/kiosk");
};

/** Human-readable activation failure; `debug` adds status/code/API for device QA. */
export function formatActivationFailure(
	err: unknown,
	opts: { debug?: boolean; apiUrl?: string; fallback: string },
): string {
	const debug = opts.debug === true;
	if (!(err instanceof ApiError)) {
		if (!debug) return opts.fallback;
		return [
			opts.fallback,
			String(err),
			opts.apiUrl ? `API=${opts.apiUrl}` : null,
		]
			.filter(Boolean)
			.join("\n");
	}
	const userMessage =
		err.status > 0 ? (err.errors[0]?.message ?? err.message) : opts.fallback;
	if (!debug) return userMessage;
	return [
		userMessage,
		`status=${err.status} code=${err.code}`,
		err.fix ? `fix=${err.fix}` : null,
		err.supportCode ? `support=${err.supportCode}` : null,
		opts.apiUrl ? `API=${opts.apiUrl}` : null,
	]
		.filter(Boolean)
		.join("\n");
}

/** `/totem`: the device exchanges the installation code for its own credential. */
export function TotemActivationPage({
	api = createStationApi(),
	apiUrl,
	debugErrors = false,
	onActivated = defaultGoKiosk,
	onAlreadyActivated,
	Logo = DefaultStationLogo,
}: {
	api?: ReturnType<typeof createStationApi>;
	/** Shown in debug error text (usually NEXT_PUBLIC_API_URL). */
	apiUrl?: string;
	/** Temporary: surface status/code/API on activation failure (QA APK). */
	debugErrors?: boolean;
	onActivated?: () => void;
	onAlreadyActivated?: () => void;
	Logo?: ComponentType<{ className?: string }>;
}) {
	const t = useTranslations("KioskStation.activation");
	const [code, setCode] = useState("");
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [checked, setChecked] = useState(false);

	// Mount-only: credential is read once from localStorage at boot.
	// biome-ignore lint/correctness/useExhaustiveDependencies: run once on mount
	useEffect(() => {
		if (readCredentials()) (onAlreadyActivated ?? onActivated)();
		setChecked(true);
	}, []);

	async function onSubmit(event: FormEvent) {
		event.preventDefault();
		const value = code.trim();
		if (!value || pending) return;
		setPending(true);
		setError(null);
		const credentials = createCredentials();
		try {
			const linked = await api.activate({ code: value, ...credentials });
			writeCredentials({
				...credentials,
				kioskId: linked.kioskId,
				kioskName: linked.kioskName,
				storeName: linked.storeName,
				activatedAt: new Date().toISOString(),
			});
			onActivated();
		} catch (err) {
			setError(
				formatActivationFailure(err, {
					debug: debugErrors,
					apiUrl,
					fallback: t("failed"),
				}),
			);
		} finally {
			setPending(false);
		}
	}

	return (
		<main className="grid min-h-dvh w-full place-items-center overflow-x-hidden bg-[linear-gradient(145deg,#e9f9f1,#eef3f9)] px-4 py-10 text-[#13231e]">
			<form
				onSubmit={onSubmit}
				aria-busy={!checked}
				className="flex w-full max-w-[550px] flex-col gap-5 rounded-3xl bg-white p-6 shadow-[0_20px_60px_rgba(16,55,35,0.12)] ring-1 ring-black/5 sm:p-10"
			>
				<div className="flex items-center justify-between gap-3">
					<Logo className="text-[#13231e]" />
					<span className="grid size-10 place-items-center rounded-xl bg-[#e8f8ee] text-[#168651]">
						<MonitorSmartphone className="size-5" />
					</span>
				</div>
				<div className="flex flex-col gap-2">
					<p className="font-bold text-[#168651] text-xs tracking-[2px]">
						{t("eyebrow")}
					</p>
					<h1 className="font-extrabold text-2xl tracking-tight sm:text-3xl">
						{t("title")}
					</h1>
					<p className="text-[#607067] text-sm leading-relaxed sm:text-base">
						{t.rich("instructions", {
							b: (chunks) => (
								<strong className="text-[#13231e]">{chunks}</strong>
							),
						})}
					</p>
				</div>
				<div className="flex flex-col gap-2">
					<Label htmlFor="station-code">{t("codeLabel")}</Label>
					<Input
						id="station-code"
						value={code}
						maxLength={80}
						autoComplete="off"
						autoCapitalize="characters"
						spellCheck={false}
						placeholder={t("codePlaceholder")}
						onChange={(event) =>
							setCode(event.target.value.toUpperCase().slice(0, 80))
						}
						className="h-14 font-mono text-[19px] tracking-wider"
					/>
				</div>
				{error ? (
					<p
						role="alert"
						className="whitespace-pre-wrap rounded-xl bg-[#fff0eb] px-4 py-3 font-semibold text-[#a34429] text-sm"
					>
						{error}
					</p>
				) : null}
				<Button
					type="submit"
					size="lg"
					disabled={!code.trim() || pending}
					className="h-12 bg-[#0ba364] font-bold text-base text-white hover:bg-[#098c55]"
				>
					{pending ? <Loader2 className="animate-spin" /> : null}
					{pending ? t("submitting") : t("submit")}
				</Button>
				<p className="text-center text-[#607067] text-xs">{t("footer")}</p>
			</form>
		</main>
	);
}
