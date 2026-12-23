import { describe, expect, it } from "bun:test";
import { createTestDb } from "@offer-hub/db/testing";
import { FakeWhatsappGateway } from "../testing/in-memory";
import { createCommunicationInfra } from "./index";

describe("createCommunicationInfra", () => {
	it("wires the unit of work, clock, D-API gateway and routing channel", async () => {
		const db = await createTestDb();
		try {
			const infra = createCommunicationInfra({ db, dapiApiKey: "k" });
			expect(infra.channel.name).toBe("whatsapp");
			expect(typeof infra.gateway.sendText).toBe("function");
			expect(infra.clock.now()).toBeInstanceOf(Date);
			// no connected number: the simulator answers
			expect(
				await infra.channel.deliver("0190a000-0000-7000-8000-000000000001", [
					{ contactId: "c", whatsapp: "11987654321", body: "Oi" },
				]),
			).toEqual([{ status: "sent", externalId: null }]);
		} finally {
			await db.close();
		}
	});

	it("uses the gateway it is given", async () => {
		const db = await createTestDb();
		try {
			const gateway = new FakeWhatsappGateway();
			expect(createCommunicationInfra({ db, gateway }).gateway).toBe(gateway);
		} finally {
			await db.close();
		}
	});

	it("works without a D-API key (WhatsApp disabled)", async () => {
		const db = await createTestDb();
		try {
			expect(createCommunicationInfra({ db }).channel.name).toBe("whatsapp");
		} finally {
			await db.close();
		}
	});
});
