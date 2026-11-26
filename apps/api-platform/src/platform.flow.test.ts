import { afterAll, describe, expect, it } from "bun:test";
import { localDate } from "@offer-hub/kernel";
import { randomUUIDv7 } from "bun";
import { type Body, createPlatformFixture } from "./testing/platform-fixture";

const f = await createPlatformFixture("mercado");
afterAll(() => f.close());

const data = async <T>(res: Response) => ((await res.json()) as Body<T>).data;

describe("OfertaHub critical flow (every area wired)", () => {
	it("store → promotion → Totem → customer answers SIM → contact in CRM → impression on the dashboard", async () => {
		const owner = f.owner.bearer;
		const today = localDate(new Date());

		const account = await data<{ status: string; hasAccess: boolean }>(
			await f.call("/v1/account", { headers: owner }),
		);
		expect(account).toMatchObject({ status: "trialing", hasAccess: true });

		const company = await data<{ id: string }>(
			await f.send("POST", "/v1/companies", owner, {
				legalName: "Mercado Central Ltda",
				tradeName: "Mercado Central",
				cnpj: "11.222.333/0001-81",
				email: "contato@mercadocentral.com.br",
				whatsapp: "(48) 99999-1234",
			}),
		);
		const store = await data<{ id: string; name: string }>(
			await f.send("POST", "/v1/stores", owner, {
				companyId: company.id,
				name: "Mercado Central Centro",
				legalName: "Mercado Central Ltda",
			}),
		);

		const published = await f.send("POST", "/v1/promotions", owner, {
			storeIds: [store.id],
			name: "Ofertas da semana",
			startsOn: today,
			endsOn: today,
			source: "manual",
			items: [
				{
					description: "Picanha Bovina",
					category: "acougue",
					priceCents: 7990,
					unit: "KG",
				},
				{
					description: "Cerveja Long Neck 330ml",
					category: "bebidas",
					priceCents: 599,
					unit: "UN",
				},
			],
		});
		expect(published.status).toBe(201);
		await published.json();

		const kiosk = await data<{ id: string }>(
			await f.send("POST", "/v1/kiosks", owner, {
				storeId: store.id,
				name: "Totem Entrada",
			}),
		);
		await (
			await f.send("POST", `/v1/kiosks/${kiosk.id}/activate`, owner, {
				plan: "monthly",
				paymentMethod: "pix",
			})
		).json();
		const { code } = await data<{ code: string }>(
			await f.send("POST", `/v1/kiosks/${kiosk.id}/pairing-code`, owner),
		);
		const device = { installationId: randomUUIDv7(), secret: "ab".repeat(32) };
		const linked = await f.send(
			"POST",
			"/v1/station/activate",
			{},
			{ code, ...device },
		);
		expect(linked.status).toBe(200);
		await linked.json();
		const station = {
			"x-station-id": device.installationId,
			"x-station-secret": device.secret,
		};

		const snapshot = await data<{
			offers: { items: number; fingerprint: string };
		}>(await f.call("/v1/station/snapshot?version=test", { headers: station }));
		expect(snapshot.offers.items).toBe(2);

		const journey = await data<{
			newContact: boolean;
			receipt: { html: string };
		}>(
			await f.send("POST", "/v1/station/journeys", station, {
				id: randomUUIDv7(),
				choice: "yes",
				name: "Maria Oliveira",
				whatsapp: "(48) 98765-4321",
				consent: true,
				fingerprint: snapshot.offers.fingerprint,
			}),
		);
		expect(journey.newContact).toBe(true);
		expect(journey.receipt.html).toContain("Picanha Bovina");
		expect(journey.receipt.html).toContain("AÇOUGUE");

		const contacts = await data<
			{ name: string; whatsapp: string; source: string }[]
		>(await f.call("/v1/contacts", { headers: owner }));
		expect(contacts).toEqual([
			expect.objectContaining({
				name: "Maria Oliveira",
				whatsapp: "48987654321",
				source: "kiosk",
			}),
		]);

		const dashboard = await data<{
			kpis: { impressions: { value: number }; newContacts: { value: number } };
		}>(
			await f.call(`/v1/analytics/dashboard?from=${today}&to=${today}`, {
				headers: owner,
			}),
		);
		expect(dashboard.kpis.impressions.value).toBe(1);
		expect(dashboard.kpis.newContacts.value).toBe(1);

		const blocked = await f.send("DELETE", `/v1/stores/${store.id}`, owner);
		expect(blocked.status).toBe(409);
		expect(((await blocked.json()) as { fix: string }).fix).toBe(
			"Inative a loja: ela mantém o histórico.",
		);
	});
});
