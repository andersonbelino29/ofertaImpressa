import { describe, expect, it } from "bun:test";
import { newKiosk } from "@offer-hub/kiosks/testing";
import {
	kioskFilterOf,
	kioskListQuerySchema,
	kioskSort,
	toKioskResponse,
} from "./kiosks.schemas";

describe("kiosks HTTP schemas", () => {
	it("parses the list query into the filter", () => {
		const query = kioskListQuerySchema.parse({
			status: "active,inactive",
			storeId: "0198a8d1-7f00-7000-8000-000000000001",
			search: "",
		});
		expect(kioskFilterOf(query)).toEqual({
			search: undefined,
			status: ["active", "inactive"],
			storeIds: ["0198a8d1-7f00-7000-8000-000000000001"],
		});
		expect(kioskSort.parse(undefined)).toEqual({
			field: "name",
			direction: "asc",
		});
	});

	it("maps dates to ISO strings and keeps nulls", () => {
		const at = new Date("2025-08-01T12:00:00.000Z");
		const response = toKioskResponse({
			...newKiosk("o", { activatedAt: at, lastSeenAt: null }),
			id: "k",
		});
		expect(response).toMatchObject({
			id: "k",
			activatedAt: "2025-08-01T12:00:00.000Z",
			lastSeenAt: null,
			createdAt: "2025-08-01T12:00:00.000Z",
		});
	});
});
