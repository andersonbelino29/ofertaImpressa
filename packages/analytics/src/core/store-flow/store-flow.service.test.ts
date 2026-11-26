import { beforeEach, describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	createTestAnalytics,
	id,
	ORG_A,
	ORG_B,
	storeRef,
	type TestAnalytics,
} from "../../testing/fixtures";
import { STORE_FLOW_ERROR } from "./store-flow";

let t: TestAnalytics;
const STORE = storeRef(1);
const USER = id(77, "0190aa00");

async function rejection(promise: Promise<unknown>) {
	const error = await promise.then(
		() => null,
		(e: unknown) => e,
	);
	expect(error).toBeInstanceOf(DomainError);
	return error as DomainError;
}

beforeEach(() => {
	t = createTestAnalytics();
	t.stores.add(ORG_A, STORE);
});

describe("StoreFlowService.save", () => {
	it("stores the value and publishes store_flow.saved", async () => {
		const flow = await t.storeFlows.save(
			ORG_A,
			{ storeId: STORE.id, day: "2026-11-10", coupons: 1420 },
			USER,
		);
		expect(flow).toEqual({
			organizationId: ORG_A,
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: 1420,
			updatedBy: USER,
			updatedAt: t.clock.now(),
		});
		expect(t.events.events).toEqual([
			{
				type: "store_flow.saved",
				organizationId: ORG_A,
				payload: {
					storeId: STORE.id,
					day: "2026-11-10",
					coupons: 1420,
					previous: null,
				},
			},
		]);
	});

	it("saving again replaces the value, never sums", async () => {
		const input = { storeId: STORE.id, day: "2026-11-09", coupons: 100 };
		await t.storeFlows.save(ORG_A, input);
		t.clock.advance();
		const flow = await t.storeFlows.save(ORG_A, { ...input, coupons: 0 });
		expect(flow).toMatchObject({ coupons: 0, updatedBy: null });
		expect(t.events.events.at(-1)?.payload).toMatchObject({
			coupons: 0,
			previous: 100,
		});
		expect(
			await t.storeFlows.get(ORG_A, { storeId: STORE.id, day: "2026-11-09" }),
		).toEqual({
			storeId: STORE.id,
			day: "2026-11-09",
			coupons: 0,
			updatedAt: t.clock.now(),
		});
	});

	it("rejects invalid input with the screen message and writes nothing", async () => {
		const error = await rejection(
			t.storeFlows.save(ORG_A, {
				storeId: STORE.id,
				day: "2026-11-10",
				coupons: -5,
			}),
		);
		expect(error.code).toBe("invalid_input");
		expect(error.errors).toEqual([
			{ path: "coupons", message: STORE_FLOW_ERROR, code: "too_small" },
		]);
		expect(t.uow.rows.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});

	it("404 for a store of another organization", async () => {
		const error = await rejection(
			t.storeFlows.save(ORG_B, {
				storeId: STORE.id,
				day: "2026-11-10",
				coupons: 1,
			}),
		);
		expect(error).toMatchObject({
			code: "not_found",
			status: 404,
			message: "Loja não encontrada.",
		});
		expect(t.events.events).toEqual([]);
	});
});

describe("StoreFlowService.get", () => {
	it("null coupons when never informed", async () => {
		expect(
			await t.storeFlows.get(ORG_A, { storeId: STORE.id, day: "2026-11-10" }),
		).toEqual({
			storeId: STORE.id,
			day: "2026-11-10",
			coupons: null,
			updatedAt: null,
		});
	});

	it("rejects a bad day and an unknown store", async () => {
		expect(
			(
				await rejection(
					t.storeFlows.get(ORG_A, { storeId: STORE.id, day: "10/11/2026" }),
				)
			).code,
		).toBe("invalid_input");
		expect(
			(
				await rejection(
					t.storeFlows.get(ORG_A, { storeId: id(9), day: "2026-11-10" }),
				)
			).code,
		).toBe("not_found");
	});
});

describe("StoreFlowService.listRange", () => {
	it("lists the range of the stores asked, nothing for an empty selection", async () => {
		await t.storeFlows.save(ORG_A, {
			storeId: STORE.id,
			day: "2026-11-09",
			coupons: 3,
		});
		await t.storeFlows.save(ORG_A, {
			storeId: STORE.id,
			day: "2026-11-11",
			coupons: 4,
		});
		const rows = await t.storeFlows.listRange(ORG_A, {
			storeIds: [STORE.id],
			from: "2026-11-01",
			to: "2026-11-10",
		});
		expect(rows.map((r) => r.coupons)).toEqual([3]);
		expect(
			await t.storeFlows.listRange(ORG_A, {
				storeIds: [],
				from: "2026-11-01",
				to: "2026-11-30",
			}),
		).toEqual([]);
	});
});
