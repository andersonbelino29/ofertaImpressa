"use client";

import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useReducer, useRef } from "react";
import { ApiError } from "../api/api-error";
import type { RuntimeAdapter } from "../api/station-api";
import { isTestEnv } from "../model/env";
import {
	inactivityLimit,
	initialRuntimeState,
	POLL_MS,
	runtimeReducer,
} from "../model/machine";
import { createWebPrinter, type Printer } from "../model/print";
import { kioskTheme } from "../model/theme";
import { useInactivity } from "../model/use-inactivity";
import type { JourneyChoice, JourneyInput } from "../types";
import { AlertBanner } from "./alert-banner";
import { FormStep } from "./form-step";
import { KioskHome } from "./kiosk-screen";
import { QuestionStep } from "./question-step";
import { StationStage } from "./station-stage";
import { StatusScreen } from "./status-screen";
import { SuccessStep } from "./success-step";

export const runtimeQueryKey = (key: string) =>
	["kiosks", "runtime", key] as const;

const newJourneyId = () => crypto.randomUUID();

/**
 * The customer journey on the Totem, shared by the paired station and the
 * admin simulation (`adapter`): HOME → QUESTION → FORM → SUCCESS, snapshot
 * every 30 s and on visibility, record with the same journey id on retries,
 * print, report the print status.
 */
export function KioskRuntime({
	adapter,
	printer = createWebPrinter(),
	onUnauthorized,
	badge,
}: {
	adapter: RuntimeAdapter;
	/** Thermal printer — web fake by default; Capacitor injects a native stub later. */
	printer?: Printer;
	/** Station mode: the device lost its link (401) → back to `/totem`. */
	onUnauthorized?: () => void;
	/** Small label over the screen (e.g. "Simulação"). */
	badge?: string;
}) {
	const t = useTranslations("KioskStation");
	const [state, dispatch] = useReducer(runtimeReducer, initialRuntimeState);
	const snapshot = useQuery({
		queryKey: runtimeQueryKey(adapter.key),
		queryFn: adapter.loadSnapshot,
		refetchInterval: isTestEnv() ? false : POLL_MS,
		refetchIntervalInBackground: true,
		retry: false,
	});
	const { refetch } = snapshot;

	const unauthorized = useCallback(
		(error: unknown) => {
			if (
				adapter.mode === "station" &&
				error instanceof ApiError &&
				error.status === 401
			) {
				onUnauthorized?.();
				return true;
			}
			return false;
		},
		[adapter.mode, onUnauthorized],
	);

	useEffect(() => {
		if (snapshot.error) unauthorized(snapshot.error);
	}, [snapshot.error, unauthorized]);

	useEffect(() => {
		const onVisibility = () => {
			if (document.visibilityState === "visible") void refetch();
		};
		document.addEventListener("visibilitychange", onVisibility);
		return () => document.removeEventListener("visibilitychange", onVisibility);
	}, [refetch]);

	useInactivity(
		inactivityLimit(state),
		() => dispatch({ type: "TIMEOUT" }),
		state.step,
	);

	const busyRef = useRef(false);
	async function submit(input: Omit<JourneyInput, "id" | "fingerprint">) {
		if (!state.journeyId || busyRef.current) return;
		busyRef.current = true;
		const id = state.journeyId;
		try {
			let recorded: Awaited<ReturnType<RuntimeAdapter["record"]>>;
			try {
				recorded = await adapter.record({
					...input,
					id,
					fingerprint: state.fingerprint ?? undefined,
				});
			} catch (error) {
				if (unauthorized(error)) return;
				if (error instanceof ApiError && error.code === "offers_changed") {
					dispatch({ type: "OFFERS_CHANGED" });
					void refetch();
				} else if (error instanceof ApiError && error.code === "conflict") {
					dispatch({ type: "RESET", alert: "noOffers" });
					void refetch();
				} else {
					dispatch({ type: "FAILED", alert: "saveFailed" });
				}
				return;
			}
			const status = await printer.print({
				id,
				html: recorded.receipt.html,
				paperWidth: recorded.receipt.paperWidth,
			});
			await adapter.reportPrint(id, status).catch(() => undefined);
			if (status === "failed")
				dispatch({ type: "FAILED", alert: "printFailed" });
			else dispatch({ type: "RECORDED" });
		} finally {
			busyRef.current = false;
		}
	}

	function choose(choice: JourneyChoice) {
		dispatch({ type: "CHOOSE", choice });
		if (choice !== "yes") void submit({ choice });
	}

	function submitForm() {
		dispatch({ type: "SUBMIT" });
		void submit({
			choice: "yes",
			name: state.name.trim(),
			whatsapp: state.phone,
			consent: state.consent,
		});
	}

	const data = snapshot.data;
	const look = data?.layout ?? { ...DEFAULT_LAYOUT };
	const theme = kioskTheme(look);

	let content: React.ReactNode;
	if (!data && snapshot.isPending) {
		content = <StatusScreen kind="loading" title={t("runtime.loading")} />;
	} else if (!data) {
		content = (
			<StatusScreen
				kind="error"
				title={t("runtime.unavailable")}
				description={
					snapshot.error instanceof ApiError && snapshot.error.status !== 0
						? snapshot.error.message
						: t("runtime.unavailableDefault")
				}
				action={{ label: t("runtime.retry"), onClick: () => void refetch() }}
			/>
		);
	} else if (state.step === "home" && data.offers.items === 0) {
		content = (
			<StatusScreen
				kind="empty"
				title={t("runtime.noOffersTitle")}
				description={t("runtime.noOffersDescription")}
			/>
		);
	} else if (state.step === "question") {
		content = (
			<QuestionStep busy={state.busy} choice={state.choice} onChoose={choose} />
		);
	} else if (state.step === "form") {
		content = (
			<FormStep
				name={state.name}
				phone={state.phone}
				consent={state.consent}
				busy={state.busy}
				submitLabel={data.layout.buttonLabel}
				onName={(name) => dispatch({ type: "SET_NAME", name })}
				onPhone={(phone) => dispatch({ type: "SET_PHONE", phone })}
				onToggleConsent={() => dispatch({ type: "TOGGLE_CONSENT" })}
				onBack={() => dispatch({ type: "BACK" })}
				onSubmit={submitForm}
			/>
		);
	} else if (state.step === "success") {
		content = <SuccessStep />;
	} else {
		content = (
			<KioskHome
				layout={data.layout}
				storeName={data.store.name}
				counter={t("runtime.counter", {
					promotions: data.offers.promotions,
					items: data.offers.items,
				})}
				footer={
					data.kiosk?.code
						? t("runtime.footer", {
								store: data.store.name,
								code: data.kiosk.code,
							})
						: data.store.name
				}
				onStart={() =>
					dispatch({
						type: "START",
						journeyId: newJourneyId(),
						fingerprint: data.offers.fingerprint,
					})
				}
			/>
		);
	}

	return (
		<StationStage theme={theme}>
			{badge ? (
				<span className="absolute top-[1.4cqh] right-[1.4cqh] z-10 rounded-full bg-black/45 px-[1.6cqh] py-[0.6cqh] font-bold text-[1.4cqh] text-white uppercase tracking-wider">
					{badge}
				</span>
			) : null}
			<AlertBanner
				message={state.alert ? t(`alerts.${state.alert}`) : null}
				onDismiss={() => dispatch({ type: "DISMISS_ALERT" })}
			/>
			{content}
		</StationStage>
	);
}
