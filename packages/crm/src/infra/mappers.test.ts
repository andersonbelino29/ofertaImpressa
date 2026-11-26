import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import { mapUniqueViolation } from "./mappers";

describe("mapUniqueViolation", () => {
	it("maps the WhatsApp index to a conflict on whatsapp", () => {
		const error = mapUniqueViolation({
			cause: { code: "23505", constraint: "contacts_org_store_whatsapp_uidx" },
		});
		expect(error).toBeInstanceOf(DomainError);
		expect(error).toMatchObject({
			code: "conflict",
			message: "Este WhatsApp já está cadastrado nesta loja.",
			errors: [{ path: "whatsapp" }],
		});
	});

	it("finds the list name index in the message", () => {
		expect(
			mapUniqueViolation({
				code: "23505",
				message: 'duplicate key value violates "contact_lists_org_name_uidx"',
			}),
		).toMatchObject({ errors: [{ path: "name" }] });
	});

	it("keeps unknown unique indexes generic and other errors as they are", () => {
		expect(
			mapUniqueViolation({ code: "23505", constraint: "x" }),
		).toMatchObject({
			code: "conflict",
			errors: undefined,
		});
		const other = new Error("boom");
		expect(mapUniqueViolation(other)).toBe(other);
		expect(mapUniqueViolation(null)).toBeNull();
	});
});
