import { describe, expect, it } from "bun:test";
import { DEFAULT_LAYOUT } from "@offer-hub/kiosks";
import { toLayoutViewResponse, toSavedLayoutResponse } from "./layouts.schemas";

describe("layouts HTTP schemas", () => {
	it("maps the resolved view", () => {
		expect(
			toLayoutViewResponse({
				storeId: "s",
				kioskId: null,
				layout: { ...DEFAULT_LAYOUT, source: "default" },
				updatedAt: null,
			}),
		).toEqual({
			storeId: "s",
			kioskId: null,
			layout: { ...DEFAULT_LAYOUT, source: "default" },
			updatedAt: null,
		});
	});

	it("maps a saved row", () => {
		const at = new Date("2025-08-01T12:00:00.000Z");
		expect(
			toSavedLayoutResponse({
				...DEFAULT_LAYOUT,
				id: "l",
				organizationId: "o",
				storeId: "s",
				kioskId: "k",
				updatedAt: at,
			}),
		).toMatchObject({
			id: "l",
			kioskId: "k",
			updatedAt: "2025-08-01T12:00:00.000Z",
		});
	});
});
