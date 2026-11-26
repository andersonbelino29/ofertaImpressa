import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { StoredErpConnection } from "../core/erp/erp-connection";
import type {
	ErpConnectionRepository,
	ErpProductRepository,
} from "../core/ports";

export const storedConnection = (
	organizationId: string,
	overrides: Partial<StoredErpConnection> = {},
): StoredErpConnection => ({
	organizationId,
	provider: "sysmo",
	baseUrl: "https://erp.example.com/api/integradorService",
	username: "user",
	passwordCipher: "enc(secret)",
	partnerKey: "sysmo",
	enabled: true,
	storeCodes: [{ storeId: randomUUIDv7(), code: "1" }],
	syncRequestedAt: null,
	createdAt: new Date("2026-09-01T12:00:00.000Z"),
	updatedAt: new Date("2026-09-01T12:00:00.000Z"),
	...overrides,
});

/** Same behavior for the in-memory fakes and the Drizzle repositories. */
export function erpRepositoriesContract(
	name: string,
	setup: () => Promise<{
		connections: ErpConnectionRepository;
		products: ErpProductRepository;
	}>,
) {
	describe(`ERP repositories contract (${name})`, () => {
		let connections: ErpConnectionRepository;
		let products: ErpProductRepository;
		beforeAll(async () => {
			({ connections, products } = await setup());
		});

		it("returns null when the organization has no connection", async () => {
			expect(await connections.find(randomUUIDv7())).toBeNull();
		});

		it("saves and reads a connection", async () => {
			const org = randomUUIDv7();
			const connection = storedConnection(org);
			expect(await connections.save(connection)).toEqual(connection);
			expect(await connections.find(org)).toEqual(connection);
		});

		it("replaces the connection on save, keeping createdAt", async () => {
			const org = randomUUIDv7();
			const first = storedConnection(org);
			await connections.save(first);
			const next = storedConnection(org, {
				username: "other",
				enabled: false,
				storeCodes: [],
				createdAt: new Date("2026-09-10T00:00:00.000Z"),
				updatedAt: new Date("2026-09-10T00:00:00.000Z"),
			});
			const saved = await connections.save(next);
			expect(saved).toEqual({ ...next, createdAt: first.createdAt });
			expect(await connections.find(org)).toEqual(saved);
		});

		it("keeps organizations apart", async () => {
			const a = randomUUIDv7();
			const b = randomUUIDv7();
			await connections.save(storedConnection(a, { username: "a" }));
			await connections.save(storedConnection(b, { username: "b" }));
			expect((await connections.find(a))?.username).toBe("a");
			expect((await connections.find(b))?.username).toBe("b");
		});

		it("lists ready connections and clears a sync request", async () => {
			const ready = randomUUIDv7();
			const disabled = randomUUIDv7();
			const empty = randomUUIDv7();
			const requestedAt = new Date("2026-09-16T16:00:00.000Z");
			await connections.save(
				storedConnection(ready, { syncRequestedAt: requestedAt }),
			);
			await connections.save(
				storedConnection(disabled, { enabled: false }),
			);
			await connections.save(storedConnection(empty, { storeCodes: [] }));
			const listed = await connections.listReady();
			expect(listed.some((row) => row.organizationId === ready)).toBe(true);
			expect(listed.some((row) => row.organizationId === disabled)).toBe(
				false,
			);
			expect(listed.some((row) => row.organizationId === empty)).toBe(false);
			await connections.clearSyncRequest(ready);
			expect((await connections.find(ready))?.syncRequestedAt).toBeNull();
		});

		const product = (code: string, description = `PRODUTO ${code}`) => ({
			code,
			description,
			unit: "UN",
			department: "MERCEARIA",
			gtin: null,
		});

		it("finds only fresh products among the codes, per organization", async () => {
			const org = randomUUIDv7();
			const other = randomUUIDv7();
			const old = new Date("2026-09-01T00:00:00.000Z");
			const recent = new Date("2026-09-10T00:00:00.000Z");
			await products.upsertMany(org, [product("1")], old);
			await products.upsertMany(org, [product("2"), product("3")], recent);
			await products.upsertMany(other, [product("4")], recent);
			const found = await products.findFresh(
				org,
				["1", "2", "4", "9"],
				new Date("2026-09-05T00:00:00.000Z"),
			);
			expect(found).toEqual([product("2")]);
		});

		it("replaces a product read again", async () => {
			const org = randomUUIDv7();
			await products.upsertMany(org, [product("1", "OLD")], new Date(0));
			const now = new Date("2026-09-10T00:00:00.000Z");
			await products.upsertMany(org, [product("1", "NEW")], now);
			expect(await products.findFresh(org, ["1"], now)).toEqual([
				product("1", "NEW"),
			]);
		});
	});
}
