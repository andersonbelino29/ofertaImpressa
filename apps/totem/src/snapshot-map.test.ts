import { canSubmitForm } from "@offer-hub/kiosk-station";
import { describe, expect, it } from "vitest";

/** Snapshot fields the HOME screen needs from GET /v1/station/snapshot. */
function homeFromSnapshot(snapshot: {
	store: { name: string };
	layout: { title: string; buttonLabel: string };
	offers: { promotions: number; items: number; fingerprint: string };
	kiosk: { code: string | null } | null;
}) {
	return {
		title: snapshot.layout.title,
		buttonLabel: snapshot.layout.buttonLabel,
		storeName: snapshot.store.name,
		kioskCode: snapshot.kiosk?.code ?? "—",
		promotions: snapshot.offers.promotions,
		items: snapshot.offers.items,
		fingerprint: snapshot.offers.fingerprint,
		canStart: snapshot.offers.items > 0,
	};
}

describe("snapshot → HOME mapping", () => {
	it("exposes layout copy, counter and fingerprint for the journey", () => {
		const home = homeFromSnapshot({
			store: { name: "Centro" },
			layout: {
				title: "OFERTAS DO DIA",
				buttonLabel: "IMPRIMIR OFERTAS",
			},
			offers: {
				promotions: 2,
				items: 5,
				fingerprint: "abc",
			},
			kiosk: { code: "A1B2C3D4E5" },
		});
		expect(home).toEqual({
			title: "OFERTAS DO DIA",
			buttonLabel: "IMPRIMIR OFERTAS",
			storeName: "Centro",
			kioskCode: "A1B2C3D4E5",
			promotions: 2,
			items: 5,
			fingerprint: "abc",
			canStart: true,
		});
	});

	it("blocks start when there are no printable items", () => {
		expect(
			homeFromSnapshot({
				store: { name: "Centro" },
				layout: { title: "OFERTAS DO DIA", buttonLabel: "IMPRIMIR OFERTAS" },
				offers: { promotions: 0, items: 0, fingerprint: "x" },
				kiosk: null,
			}).canStart,
		).toBe(false);
	});
});

describe("LGPD form gate", () => {
	it("requires name, WhatsApp and consent", () => {
		expect(
			canSubmitForm({ name: "Ana", phone: "48999999999", consent: true }),
		).toBe(true);
		expect(
			canSubmitForm({ name: "An", phone: "48999999999", consent: true }),
		).toBe(false);
		expect(
			canSubmitForm({ name: "Ana", phone: "4899999999", consent: true }),
		).toBe(false);
		expect(
			canSubmitForm({ name: "Ana", phone: "48999999999", consent: false }),
		).toBe(false);
	});
});
