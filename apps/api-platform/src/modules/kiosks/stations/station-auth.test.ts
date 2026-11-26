import { describe, expect, it } from "bun:test";
import { createKiosksTestbed } from "@offer-hub/kiosks/testing";
import { Elysia } from "elysia";
import {
	STATION_CREDENTIAL_NOTE,
	STATION_ID_HEADER,
	STATION_SECRET_HEADER,
	stationAuthPlugin,
} from "./station-auth";

describe("stationAuthPlugin", () => {
	it("resolves the station scope from the headers or throws 401", async () => {
		const t = createKiosksTestbed({
			generatePairingCode: () => "CD".repeat(16),
		});
		const kiosk = await t.activeKiosk();
		await t.module.stations.createPairingCode(t.organizationId, kiosk.id);
		const device = {
			installationId: crypto.randomUUID(),
			secret: "1".repeat(64),
		};
		await t.module.stations.activate({ code: "CD".repeat(16), ...device });

		const app = new Elysia()
			.onError(({ error }) => {
				const status = (error as { status?: number }).status ?? 500;
				return new Response(String((error as Error).message), { status });
			})
			.use(stationAuthPlugin(t.module.stations))
			.get("/who", ({ station }) => ({ kioskId: station.kiosk?.id }), {
				station: true,
			});

		const ok = await app.handle(
			new Request("http://localhost/who", {
				headers: {
					[STATION_ID_HEADER]: device.installationId,
					[STATION_SECRET_HEADER]: device.secret,
				},
			}),
		);
		expect(await ok.json()).toEqual({ kioskId: kiosk.id });
		const refused = await app.handle(new Request("http://localhost/who"));
		expect(refused.status).toBe(401);
		expect(await refused.text()).toBe(
			"Estação não autorizada. Confira o vínculo no administrativo.",
		);
		expect(STATION_CREDENTIAL_NOTE).toContain(STATION_SECRET_HEADER);
	});
});
