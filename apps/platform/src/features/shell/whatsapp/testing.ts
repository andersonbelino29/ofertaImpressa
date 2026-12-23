import type { WhatsappStatus, WhatsappTemplate } from "./model/types";

/** Builders for screen tests (API shapes). */
export function whatsappStatus(
	overrides: Partial<WhatsappStatus> = {},
): WhatsappStatus {
	return {
		configured: true,
		status: "not_connected",
		mode: null,
		phoneNumber: null,
		connectedAt: null,
		...overrides,
	};
}

export const CONNECTED = whatsappStatus({
	status: "connected",
	mode: "normal",
	phoneNumber: "+5511999990000",
	connectedAt: "2026-11-10T12:00:00.000Z",
});

export function whatsappTemplate(
	overrides: Partial<WhatsappTemplate> = {},
): WhatsappTemplate {
	return {
		id: "0190a000-0000-7000-8000-0000000000t1",
		name: "quinta_da_carne",
		language: "pt_BR",
		category: "marketing",
		status: "approved",
		body: "Olá [NOME]! Ofertas no [LOJA].",
		createdAt: "2026-11-10T12:00:00.000Z",
		updatedAt: "2026-11-10T12:00:00.000Z",
		...overrides,
	};
}
