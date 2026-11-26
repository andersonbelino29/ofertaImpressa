import { describe, expect, it } from "bun:test";
import {
	CAMPAIGN_TRANSITIONS,
	canTransition,
	isDeletable,
	isEditable,
	MESSAGE_CAMPAIGN_STATUSES,
	type MessageCampaignStatus,
	transitionError,
} from "./message-campaign";

const ALLOWED: [MessageCampaignStatus, MessageCampaignStatus][] = [
	["draft", "scheduled"],
	["draft", "sent"],
	["scheduled", "scheduled"],
	["scheduled", "sent"],
	["scheduled", "canceled"],
];

describe("campaign status transitions", () => {
	for (const from of MESSAGE_CAMPAIGN_STATUSES) {
		for (const to of MESSAGE_CAMPAIGN_STATUSES) {
			const allowed = ALLOWED.some(([f, t]) => f === from && t === to);
			it(`${from} → ${to} is ${allowed ? "allowed" : "refused"}`, () => {
				expect(canTransition(from, to)).toBe(allowed);
			});
		}
	}

	it("sent and canceled are final", () => {
		expect(CAMPAIGN_TRANSITIONS.sent).toEqual([]);
		expect(CAMPAIGN_TRANSITIONS.canceled).toEqual([]);
	});

	it.each([
		["draft", true, true],
		["scheduled", true, false],
		["sent", false, false],
		["canceled", false, true],
	] as const)(
		"%s: editable %p, deletable %p",
		(status, editable, deletable) => {
			expect(isEditable(status)).toBe(editable);
			expect(isDeletable(status)).toBe(deletable);
		},
	);

	it.each([
		["draft", "Esta campanha não pode voltar para rascunho."],
		["scheduled", "Só é possível agendar campanhas em rascunho ou agendadas."],
		[
			"sent",
			"Esta campanha não pode ser enviada: ela já foi enviada ou cancelada.",
		],
		["canceled", "Só é possível cancelar campanhas agendadas."],
	] as const)("transition error to %s speaks Portuguese", (to, message) => {
		const error = transitionError("sent", to);
		expect(error).toMatchObject({
			code: "invalid_transition",
			status: 409,
			message,
			details: { entity: "message_campaign", from: "sent", to },
		});
	});
});
