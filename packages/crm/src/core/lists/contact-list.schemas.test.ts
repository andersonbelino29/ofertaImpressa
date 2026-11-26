import { describe, expect, it } from "bun:test";
import {
	CONTACT_LIST_MESSAGES,
	contactListInputSchema,
	contactListMembersInputSchema,
	contactListPatchSchema,
} from "./contact-list.schemas";

const ID = "0190a000-0000-7000-8000-000000000001";

describe("contact list schemas", () => {
	it("trims the name, empties the description to null and dedupes members", () => {
		expect(
			contactListInputSchema.parse({
				name: "  VIP ",
				description: "  ",
				contactIds: [ID, ID],
			}),
		).toEqual({ name: "VIP", description: null, contactIds: [ID] });
		expect(contactListInputSchema.parse({ name: "Vazia" })).toEqual({
			name: "Vazia",
			description: null,
			contactIds: [],
		});
	});

	it("explains a blank or long name and a long description", () => {
		const messages = (raw: unknown) =>
			contactListPatchSchema.safeParse(raw).error?.issues.map((i) => i.message);
		expect(messages({ name: " " })).toEqual([CONTACT_LIST_MESSAGES.name]);
		expect(messages({ name: "x".repeat(121) })).toEqual([
			CONTACT_LIST_MESSAGES.nameMax,
		]);
		expect(messages({ description: "x".repeat(501) })).toEqual([
			CONTACT_LIST_MESSAGES.description,
		]);
	});

	it("needs at least one member to add", () => {
		expect(
			contactListMembersInputSchema.safeParse({ contactIds: [] }).success,
		).toBe(false);
	});
});
