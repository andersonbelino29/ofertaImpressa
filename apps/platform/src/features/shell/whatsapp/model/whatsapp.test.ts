import { describe, expect, it } from "vitest";
import { whatsappStatus, whatsappTemplate } from "../testing";
import {
	approvedTemplates,
	connectionPill,
	emptyTemplateForm,
	isWhatsappConnected,
	isWithinSession,
	SESSION_WINDOW_MS,
	sdkMode,
	templateServerErrors,
	templateTone,
	toTemplateInput,
	validateTemplateForm,
} from "./whatsapp";

const NOW = Date.parse("2026-11-10T12:00:00.000Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe("connection", () => {
	it("is connected only with the `connected` status", () => {
		expect(isWhatsappConnected(undefined)).toBe(false);
		expect(isWhatsappConnected(whatsappStatus({ status: "pending" }))).toBe(
			false,
		);
		expect(isWhatsappConnected(whatsappStatus({ status: "connected" }))).toBe(
			true,
		);
	});

	it("picks the pill: loading until the status is known", () => {
		expect(connectionPill(undefined, true)).toBe("loading");
		expect(connectionPill(undefined, false)).toBe("loading");
		expect(connectionPill(whatsappStatus({ status: "pending" }), true)).toBe(
			"loading",
		);
		expect(connectionPill(whatsappStatus({ status: "pending" }), false)).toBe(
			"pending",
		);
	});

	it("names the mode the way D-API does", () => {
		expect(sdkMode("normal")).toBe("standard");
		expect(sdkMode("coexistence")).toBe("coexistence");
	});
});

describe("templates", () => {
	it("keeps only the approved ones", () => {
		const approved = whatsappTemplate({ id: "a" });
		expect(
			approvedTemplates([
				approved,
				whatsappTemplate({ id: "b", status: "pending" }),
				whatsappTemplate({ id: "c", status: "rejected" }),
			]),
		).toEqual([approved]);
		expect(approvedTemplates(undefined)).toEqual([]);
	});

	it("has a tone for every status", () => {
		expect(templateTone("approved")).toBe("success");
		expect(templateTone("pending")).toBe("warning");
		expect(templateTone("paused")).toBe("muted");
		expect(templateTone("disabled")).toBe("muted");
		expect(templateTone("rejected")).toBe("destructive");
	});

	it("validates like the API", () => {
		expect(validateTemplateForm(emptyTemplateForm)).toEqual({
			name: "required",
			body: "required",
		});
		expect(
			validateTemplateForm({
				...emptyTemplateForm,
				name: "Nome Ruim",
				body: "x",
			}),
		).toEqual({ name: "nameFormat" });
		expect(
			validateTemplateForm({
				...emptyTemplateForm,
				name: "a".repeat(61),
				body: "x".repeat(1025),
			}),
		).toEqual({ name: "nameFormat", body: "tooLong" });
		expect(
			validateTemplateForm({
				name: "quinta_da_carne",
				category: "utility",
				body: "Oi",
			}),
		).toEqual({});
	});

	it("trims the form into the API input", () => {
		expect(
			toTemplateInput({ name: " quinta ", category: "utility", body: " Oi " }),
		).toEqual({ name: "quinta", category: "utility", body: "Oi" });
	});

	it("maps the API's field errors to the form's fields", () => {
		expect(
			templateServerErrors({
				errors: [
					{ path: "name", message: "Nome em uso" },
					{ path: "name", message: "outra" },
					{ path: "body", message: "Texto" },
					{ path: "language", message: "ignored" },
				],
			}),
		).toEqual({ name: "Nome em uso", body: "Texto" });
		expect(templateServerErrors({})).toEqual({});
	});
});

describe("isWithinSession", () => {
	const inbound = (createdAt: string) => ({ direction: "inbound", createdAt });
	const outbound = (createdAt: string) => ({
		direction: "outbound",
		createdAt,
	});

	it("is open for 24h after the contact's last message, strictly", () => {
		expect(isWithinSession([inbound(ago(1000))], NOW)).toBe(true);
		expect(isWithinSession([inbound(ago(SESSION_WINDOW_MS - 1))], NOW)).toBe(
			true,
		);
		expect(isWithinSession([inbound(ago(SESSION_WINDOW_MS))], NOW)).toBe(false);
	});

	it("uses the latest inbound message and ignores what we sent", () => {
		expect(
			isWithinSession(
				[
					inbound(ago(SESSION_WINDOW_MS * 2)),
					outbound(ago(1000)),
					inbound(ago(2000)),
				],
				NOW,
			),
		).toBe(true);
		expect(isWithinSession([outbound(ago(1000))], NOW)).toBe(false);
	});

	it("is closed without a conversation", () => {
		expect(isWithinSession([], NOW)).toBe(false);
		expect(isWithinSession(undefined, NOW)).toBe(false);
	});
});
