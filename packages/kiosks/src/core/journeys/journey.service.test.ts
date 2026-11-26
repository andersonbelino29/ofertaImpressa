import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import {
	createKiosksTestbed,
	InMemoryUnitOfWork,
	printableOffers,
	stationSecret,
} from "../../testing";
import type { RuntimeScope } from "../stations/station.service";
import { CONTACT_DATA_INVALID } from "./journey";
import { JOURNEY_NOT_HERE, NO_OFFERS, OFFERS_CHANGED } from "./journey.service";

async function stationScope(uow?: InMemoryUnitOfWork) {
	const t = createKiosksTestbed({
		uow,
		generatePairingCode: () => "AB".repeat(16),
	});
	const kiosk = await t.activeKiosk({ paperWidth: 58 });
	const device = { installationId: randomUUIDv7(), secret: stationSecret("d") };
	await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
	await t.module.stations.activate({ code: "AB".repeat(16), ...device });
	const scope = await t.module.stations.authenticate(
		device.installationId,
		device.secret,
	);
	t.events.events.length = 0;
	return { t, kiosk, scope };
}

const customer = {
	name: "Maria Souza",
	whatsapp: "(48) 99999-1234",
	consent: true,
};

describe("JourneyService.record", () => {
	it("records a 'no' with the categories printed and returns the receipt", async () => {
		const { t, kiosk, scope } = await stationScope();
		const id = randomUUIDv7();
		const result = await t.module.journeys.record(scope, {
			id,
			choice: "no",
			fingerprint: t.offers.offers.fingerprint,
		});
		expect(result).toEqual({
			journeyId: id,
			choice: "no",
			newContact: false,
			receipt: { html: t.offers.offers.receiptHtml, paperWidth: 58 },
		});
		const stored = await t.uow.repos.journeys.findById(t.organizationId, id);
		expect(stored).toMatchObject({
			storeId: t.store.id,
			kioskId: kiosk.id,
			origin: "station",
			choice: "no",
			requestedAt: t.clock.now(),
			answeredAt: t.clock.now(),
			categories: [
				{ name: "Açougue", items: 1 },
				{ name: "Bebidas", items: 1 },
				{ name: "Hortifruti", items: 1 },
			],
			printStatus: null,
		});
		expect(t.events.events).toEqual([
			{
				type: "journey.recorded",
				organizationId: t.organizationId,
				payload: {
					journeyId: id,
					storeId: t.store.id,
					kioskId: kiosk.id,
					origin: "station",
				},
			},
			{
				type: "journey.answered",
				organizationId: t.organizationId,
				payload: {
					journeyId: id,
					storeId: t.store.id,
					kioskId: kiosk.id,
					origin: "station",
					choice: "no",
					contactId: null,
					newContact: false,
				},
			},
		]);
		expect(t.offers.calls.at(-1)).toMatchObject({
			date: "2025-08-01",
			paperWidth: 58,
		});
	});

	it("'yes' registers a new contact from the kiosk", async () => {
		const { t, scope } = await stationScope();
		const result = await t.module.journeys.record(scope, {
			id: randomUUIDv7(),
			choice: "yes",
			...customer,
		});
		expect(result).toMatchObject({ choice: "yes", newContact: true });
		expect(t.contacts.contacts).toEqual([
			expect.objectContaining({
				storeId: t.store.id,
				name: "Maria Souza",
				whatsapp: "48999991234",
				consent: true,
				source: "kiosk",
			}),
		]);
	});

	it("'yes' with a number already in the store is stored as registered", async () => {
		const { t, scope } = await stationScope();
		await t.module.journeys.record(scope, {
			id: randomUUIDv7(),
			choice: "yes",
			...customer,
		});
		const id = randomUUIDv7();
		const again = await t.module.journeys.record(scope, {
			id,
			choice: "yes",
			...customer,
		});
		expect(again).toMatchObject({ choice: "registered", newContact: false });
		const stored = await t.uow.repos.journeys.findById(t.organizationId, id);
		expect(stored?.contactId).toBe(t.contacts.contacts[0]?.id ?? "");
		expect(t.contacts.contacts).toHaveLength(1);
	});

	it("is idempotent: the answer is written once", async () => {
		const { t, scope } = await stationScope();
		const id = randomUUIDv7();
		await t.module.journeys.record(scope, { id, choice: "yes", ...customer });
		const retry = await t.module.journeys.record(scope, { id, choice: "no" });
		expect(retry).toMatchObject({
			journeyId: id,
			choice: "yes",
			newContact: true,
		});
		expect(t.contacts.contacts).toHaveLength(1);
		expect(t.events.types()).toEqual(["journey.recorded", "journey.answered"]);
	});

	it("answers an existing journey that has no answer yet", async () => {
		const { t, kiosk, scope } = await stationScope();
		const id = randomUUIDv7();
		await t.uow.run((repos) =>
			repos.journeys.insert({
				id,
				organizationId: t.organizationId,
				storeId: t.store.id,
				kioskId: kiosk.id,
				origin: "station",
				requestedAt: t.clock.now(),
				choice: null,
				answeredAt: null,
				contactId: null,
				newContact: false,
				categories: [],
				printStatus: null,
				printStatusAt: null,
			}),
		);
		const result = await t.module.journeys.record(scope, {
			id,
			choice: "registered",
		});
		expect(result.choice).toBe("registered");
		expect(t.events.types()).toEqual(["journey.answered"]);
	});

	it("refuses a 'yes' without name, WhatsApp or consent, per field", async () => {
		const { t, scope } = await stationScope();
		await expect(
			t.module.journeys.record(scope, {
				id: randomUUIDv7(),
				choice: "yes",
				name: "Al",
				whatsapp: "123",
			}),
		).rejects.toMatchObject({
			code: "invalid_input",
			fix: CONTACT_DATA_INVALID,
			errors: [
				{ path: "name", message: CONTACT_DATA_INVALID },
				{ path: "whatsapp", message: CONTACT_DATA_INVALID },
				{ path: "consent", message: CONTACT_DATA_INVALID },
			],
		});
		await expect(
			t.module.journeys.record(scope, {
				id: randomUUIDv7(),
				choice: "yes",
				...customer,
				consent: false,
			}),
		).rejects.toMatchObject({ errors: [{ path: "consent" }] });
		expect(t.contacts.contacts).toHaveLength(0);
	});

	it("refuses an invalid answer", async () => {
		const { t, scope } = await stationScope();
		await expect(
			t.module.journeys.record(scope, { id: randomUUIDv7(), choice: "talvez" }),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path: "choice", message: "Resposta inválida." }],
		});
	});

	it("409 when the store has no offers today", async () => {
		const { t, scope } = await stationScope();
		t.offers.offers = printableOffers([]);
		await expect(
			t.module.journeys.record(scope, { id: randomUUIDv7(), choice: "no" }),
		).rejects.toMatchObject({
			code: "conflict",
			status: 409,
			message: NO_OFFERS,
		});
	});

	it("409 offers_changed when the fingerprint differs", async () => {
		const { t, scope } = await stationScope();
		const id = randomUUIDv7();
		await expect(
			t.module.journeys.record(scope, { id, choice: "no", fingerprint: "old" }),
		).rejects.toMatchObject({
			code: "offers_changed",
			status: 409,
			message: OFFERS_CHANGED,
		});
		expect(
			await t.uow.repos.journeys.findById(t.organizationId, id),
		).toBeNull();
	});

	it("refuses a journey of another kiosk", async () => {
		const { t, scope } = await stationScope();
		const id = randomUUIDv7();
		await t.module.journeys.record(scope, { id, choice: "no" });
		const simulation = await t.module.stations.simulationScope(
			t.organizationId,
			t.store.id,
		);
		await expect(
			t.module.journeys.record(simulation, { id, choice: "no" }),
		).rejects.toMatchObject({ code: "not_found", message: JOURNEY_NOT_HERE });
	});

	it("simulation journeys create contacts with source simulation", async () => {
		const t = createKiosksTestbed();
		const scope = await t.module.stations.simulationScope(
			t.organizationId,
			t.store.id,
		);
		const id = randomUUIDv7();
		const result = await t.module.journeys.record(scope, {
			id,
			choice: "yes",
			...customer,
		});
		expect(result.receipt.paperWidth).toBe(80);
		expect(t.contacts.contacts[0]?.source).toBe("simulation");
		const stored = await t.uow.repos.journeys.findById(t.organizationId, id);
		expect(stored).toMatchObject({ origin: "simulation", kioskId: null });
	});

	it("records nothing and publishes nothing when the write fails", async () => {
		const uow = new InMemoryUnitOfWork();
		const { t, scope } = await stationScope(uow);
		uow.failNext("journeys.insert");
		const id = randomUUIDv7();
		await expect(
			t.module.journeys.record(scope, { id, choice: "no" }),
		).rejects.toThrow("injected failure");
		expect(t.events.events).toEqual([]);
		expect(uow.state.journeys.size).toBe(0);
	});
});

describe("JourneyService.reportPrintStatus", () => {
	async function recorded() {
		const ctx = await stationScope();
		const id = randomUUIDv7();
		await ctx.t.module.journeys.record(ctx.scope, { id, choice: "no" });
		return { ...ctx, id };
	}

	it("stores the status and never downgrades submitted", async () => {
		const { t, scope, id } = await recorded();
		expect(
			await t.module.journeys.reportPrintStatus(scope, id, {
				status: "failed",
			}),
		).toEqual({ journeyId: id, printStatus: "failed" });
		t.clock.advance();
		await t.module.journeys.reportPrintStatus(scope, id, {
			status: "submitted",
		});
		const result = await t.module.journeys.reportPrintStatus(scope, id, {
			status: "unknown",
		});
		expect(result.printStatus).toBe("submitted");
		const stored = await t.uow.repos.journeys.findById(t.organizationId, id);
		expect(stored).toMatchObject({
			printStatus: "submitted",
			printStatusAt: t.clock.now(),
		});
	});

	it("404 for an unknown journey or one of another scope", async () => {
		const { t, scope, id } = await recorded();
		await expect(
			t.module.journeys.reportPrintStatus(scope, randomUUIDv7(), {
				status: "submitted",
			}),
		).rejects.toMatchObject({ code: "not_found", message: JOURNEY_NOT_HERE });
		const simulation: RuntimeScope = {
			...scope,
			origin: "simulation",
			kiosk: null,
		};
		await expect(
			t.module.journeys.reportPrintStatus(simulation, id, {
				status: "submitted",
			}),
		).rejects.toMatchObject({ code: "not_found" });
	});

	it("refuses an unknown status", async () => {
		const { t, scope, id } = await recorded();
		await expect(
			t.module.journeys.reportPrintStatus(scope, id, { status: "printed" }),
		).rejects.toMatchObject({ code: "invalid_input" });
	});
});
