import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { mapUniqueViolation, toKiosk } from "./mappers";

describe("mapUniqueViolation", () => {
	it("maps each unique index to its field", () => {
		for (const [constraint, field] of [
			["kiosks_code_uidx", "code"],
			["kiosk_installations_installation_uidx", "installationId"],
			["kiosk_installations_pkey", "kioskId"],
			["kiosk_journeys_pkey", "id"],
		]) {
			const error = mapUniqueViolation({
				code: "23505",
				constraint,
			}) as DomainError;
			expect(error).toBeInstanceOf(DomainError);
			expect(error.errors?.[0]?.path).toBe(field);
		}
	});

	it("reads the driver error wrapped in cause or named only in the message", () => {
		const wrapped = mapUniqueViolation(
			Object.assign(new Error("Failed query"), {
				cause: { code: "23505", message: 'violates "kiosks_code_uidx"' },
			}),
		) as DomainError;
		expect(wrapped.errors?.[0]?.path).toBe("code");
	});

	it("is a generic conflict for an unknown index", () => {
		const error = mapUniqueViolation({
			code: "23505",
			constraint: "x",
		}) as DomainError;
		expect(error.code).toBe("conflict");
		expect(error.errors).toBeUndefined();
	});

	it("returns any other error unchanged", () => {
		const original = new Error("connection lost");
		expect(mapUniqueViolation(original)).toBe(original);
		expect(mapUniqueViolation(null)).toBeNull();
	});
});

describe("toKiosk", () => {
	it("narrows the numeric and paper columns", () => {
		const at = new Date();
		const kiosk = toKiosk({
			id: "k",
			organizationId: "o",
			storeId: "s",
			name: "T",
			code: null,
			status: "active",
			licensePlan: null,
			paymentMethod: null,
			activatedAt: null,
			printerModel: "Elgin i9",
			screenInches: "21.5" as unknown as number,
			orientation: "vertical",
			paperWidth: 58,
			lastSeenAt: null,
			createdAt: at,
			updatedAt: at,
		});
		expect(kiosk).toMatchObject({ screenInches: 21.5, paperWidth: 58 });
		expect(toKiosk({ ...kiosk, paperWidth: 99 }).paperWidth).toBe(80);
	});
});
