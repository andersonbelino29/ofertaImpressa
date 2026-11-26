import { describe, expect, it } from "vitest";
import {
	FORM_TIMEOUT_MS,
	inactivityLimit,
	initialRuntimeState,
	QUESTION_TIMEOUT_MS,
	type RuntimeEvent,
	type RuntimeState,
	runtimeReducer,
	SUCCESS_MS,
} from "./machine";

const run = (
	events: RuntimeEvent[],
	from: RuntimeState = initialRuntimeState,
) => events.reduce(runtimeReducer, from);
const start: RuntimeEvent = {
	type: "START",
	journeyId: "j-1",
	fingerprint: "fp",
};

describe("runtimeReducer", () => {
	it("HOME tap creates the journey and asks the question", () => {
		expect(run([start])).toMatchObject({
			step: "question",
			journeyId: "j-1",
			fingerprint: "fp",
		});
	});

	it("ignores START outside HOME or while busy", () => {
		const question = run([start]);
		expect(runtimeReducer(question, { ...start, journeyId: "j-2" })).toBe(
			question,
		);
	});

	it("SIM goes to the form; NÃO and JÁ SOU CADASTRADO start recording", () => {
		expect(run([start, { type: "CHOOSE", choice: "yes" }]).step).toBe("form");
		expect(run([start, { type: "CHOOSE", choice: "no" }])).toMatchObject({
			step: "question",
			choice: "no",
			busy: true,
		});
		expect(run([start, { type: "CHOOSE", choice: "registered" }]).choice).toBe(
			"registered",
		);
	});

	it("ignores CHOOSE outside the question or while busy", () => {
		expect(run([{ type: "CHOOSE", choice: "no" }])).toEqual(
			initialRuntimeState,
		);
		const busy = run([start, { type: "CHOOSE", choice: "no" }]);
		expect(runtimeReducer(busy, { type: "CHOOSE", choice: "yes" })).toBe(busy);
	});

	it("fills the form, goes back and submits", () => {
		const form = run([
			start,
			{ type: "CHOOSE", choice: "yes" },
			{ type: "SET_NAME", name: "ANA" },
			{ type: "SET_PHONE", phone: "48999991234" },
			{ type: "TOGGLE_CONSENT" },
		]);
		expect(form).toMatchObject({
			name: "ANA",
			phone: "48999991234",
			consent: true,
		});
		expect(runtimeReducer(form, { type: "BACK" }).step).toBe("question");
		const submitted = runtimeReducer(form, { type: "SUBMIT" });
		expect(submitted).toMatchObject({ busy: true, choice: "yes" });
		expect(runtimeReducer(submitted, { type: "BACK" })).toBe(submitted);
		expect(runtimeReducer(submitted, { type: "SUBMIT" })).toBe(submitted);
		expect(runtimeReducer(initialRuntimeState, { type: "SUBMIT" })).toBe(
			initialRuntimeState,
		);
		expect(runtimeReducer(initialRuntimeState, { type: "BACK" })).toBe(
			initialRuntimeState,
		);
	});

	it("keeps the journey id on failure (retry) and shows the alert", () => {
		const failed = run([
			start,
			{ type: "CHOOSE", choice: "no" },
			{ type: "FAILED", alert: "saveFailed" },
		]);
		expect(failed).toMatchObject({
			busy: false,
			journeyId: "j-1",
			alert: "saveFailed",
		});
		expect(runtimeReducer(failed, { type: "DISMISS_ALERT" }).alert).toBeNull();
	});

	it("success, offers changed and reset go back to a clean HOME", () => {
		const recorded = run([
			start,
			{ type: "CHOOSE", choice: "no" },
			{ type: "RECORDED" },
		]);
		expect(recorded).toMatchObject({ step: "success", busy: false });
		expect(run([{ type: "TIMEOUT" }], recorded)).toEqual(initialRuntimeState);
		expect(run([start, { type: "OFFERS_CHANGED" }])).toEqual({
			...initialRuntimeState,
			alert: "offersChanged",
		});
		expect(run([start, { type: "RESET" }])).toEqual(initialRuntimeState);
		expect(run([start, { type: "RESET", alert: "noOffers" }]).alert).toBe(
			"noOffers",
		);
	});

	it("TIMEOUT never interrupts a recording nor HOME", () => {
		const busy = run([start, { type: "CHOOSE", choice: "no" }]);
		expect(runtimeReducer(busy, { type: "TIMEOUT" })).toBe(busy);
		expect(runtimeReducer(initialRuntimeState, { type: "TIMEOUT" })).toBe(
			initialRuntimeState,
		);
		const form = run([
			start,
			{ type: "CHOOSE", choice: "yes" },
			{ type: "SET_NAME", name: "X" },
		]);
		expect(runtimeReducer(form, { type: "TIMEOUT" })).toEqual(
			initialRuntimeState,
		);
	});
});

describe("inactivityLimit", () => {
	it("60 s question, 120 s form, 5 s success, none on HOME or busy", () => {
		expect(inactivityLimit(initialRuntimeState)).toBeNull();
		expect(inactivityLimit(run([start]))).toBe(QUESTION_TIMEOUT_MS);
		expect(
			inactivityLimit(run([start, { type: "CHOOSE", choice: "yes" }])),
		).toBe(FORM_TIMEOUT_MS);
		expect(
			inactivityLimit(run([start, { type: "CHOOSE", choice: "no" }])),
		).toBeNull();
		expect(
			inactivityLimit(
				run([start, { type: "CHOOSE", choice: "no" }, { type: "RECORDED" }]),
			),
		).toBe(SUCCESS_MS);
		expect(QUESTION_TIMEOUT_MS).toBe(60_000);
		expect(FORM_TIMEOUT_MS).toBe(120_000);
		expect(SUCCESS_MS).toBe(5_000);
	});
});
