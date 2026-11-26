import { describe, expect, it } from "bun:test";
import { toWelcomeResponse } from "./welcome-messages.schemas";

describe("toWelcomeResponse", () => {
	it("maps the saved date, or null for the default text", () => {
		const at = new Date("2026-11-10T12:00:00.000Z");
		expect(
			toWelcomeResponse({
				storeId: "s",
				body: "Oi",
				isDefault: false,
				updatedAt: at,
			}),
		).toEqual({
			storeId: "s",
			body: "Oi",
			isDefault: false,
			updatedAt: at.toISOString(),
		});
		expect(
			toWelcomeResponse({
				storeId: "s",
				body: "Oi",
				isDefault: true,
				updatedAt: null,
			}),
		).toMatchObject({ isDefault: true, updatedAt: null });
	});
});
