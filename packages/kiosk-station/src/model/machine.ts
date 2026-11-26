import type { JourneyChoice } from "../types";

/** Inactivity limits of each step (ms); HOME waits forever. */
export const QUESTION_TIMEOUT_MS = 60_000;
export const FORM_TIMEOUT_MS = 120_000;
export const SUCCESS_MS = 5_000;
/** Snapshot refresh (offers, layout) and heartbeat. */
export const POLL_MS = 30_000;

export type Step = "home" | "question" | "form" | "success";

/** Banner messages (keys of `KioskStation.alerts`). */
export type AlertKey =
	| "saveFailed"
	| "offersChanged"
	| "recordFailed"
	| "printFailed"
	| "noOffers";

export type RuntimeState = {
	step: Step;
	/** Device-generated journey id: reused on retries, new on each HOME tap. */
	journeyId: string | null;
	/** `offers.fingerprint` of the snapshot the customer saw when tapping. */
	fingerprint: string | null;
	choice: JourneyChoice | null;
	name: string;
	phone: string;
	consent: boolean;
	busy: boolean;
	alert: AlertKey | null;
};

export type RuntimeEvent =
	| { type: "START"; journeyId: string; fingerprint: string }
	| { type: "CHOOSE"; choice: JourneyChoice }
	| { type: "SUBMIT" }
	| { type: "BACK" }
	| { type: "SET_NAME"; name: string }
	| { type: "SET_PHONE"; phone: string }
	| { type: "TOGGLE_CONSENT" }
	| { type: "RECORDED" }
	| { type: "FAILED"; alert: AlertKey }
	| { type: "OFFERS_CHANGED" }
	| { type: "TIMEOUT" }
	| { type: "RESET"; alert?: AlertKey }
	| { type: "DISMISS_ALERT" };

export const initialRuntimeState: RuntimeState = {
	step: "home",
	journeyId: null,
	fingerprint: null,
	choice: null,
	name: "",
	phone: "",
	consent: false,
	busy: false,
	alert: null,
};

const home = (alert: AlertKey | null = null): RuntimeState => ({
	...initialRuntimeState,
	alert,
});

/**
 * HOME → QUESTION → (FORM →) busy → SUCCESS → HOME. Answers are recorded with
 * the same journey id until the customer goes back to HOME.
 */
export function runtimeReducer(
	state: RuntimeState,
	event: RuntimeEvent,
): RuntimeState {
	switch (event.type) {
		case "START":
			if (state.step !== "home" || state.busy) return state;
			return {
				...home(),
				step: "question",
				journeyId: event.journeyId,
				fingerprint: event.fingerprint,
			};
		case "CHOOSE":
			if (state.step !== "question" || state.busy) return state;
			if (event.choice === "yes")
				return { ...state, step: "form", choice: "yes", alert: null };
			return { ...state, choice: event.choice, busy: true, alert: null };
		case "SUBMIT":
			if (state.step !== "form" || state.busy) return state;
			return { ...state, choice: "yes", busy: true, alert: null };
		case "BACK":
			if (state.step !== "form" || state.busy) return state;
			return { ...state, step: "question" };
		case "SET_NAME":
			return { ...state, name: event.name };
		case "SET_PHONE":
			return { ...state, phone: event.phone };
		case "TOGGLE_CONSENT":
			return { ...state, consent: !state.consent };
		case "RECORDED":
			return { ...state, step: "success", busy: false, alert: null };
		case "FAILED":
			return { ...state, busy: false, alert: event.alert };
		case "OFFERS_CHANGED":
			return home("offersChanged");
		case "TIMEOUT":
			if (state.busy || state.step === "home") return state;
			return home();
		case "RESET":
			return home(event.alert ?? null);
		case "DISMISS_ALERT":
			return { ...state, alert: null };
	}
}

/** How long the current step waits without activity; `null` = no timer. */
export function inactivityLimit(state: RuntimeState): number | null {
	if (state.busy) return null;
	if (state.step === "question") return QUESTION_TIMEOUT_MS;
	if (state.step === "form") return FORM_TIMEOUT_MS;
	if (state.step === "success") return SUCCESS_MS;
	return null;
}
