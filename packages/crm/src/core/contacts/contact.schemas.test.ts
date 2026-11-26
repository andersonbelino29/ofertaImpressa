import { describe, expect, it } from "bun:test";
import {
	CONTACT_MESSAGES,
	contactBulkInputSchema,
	contactInputSchema,
	contactPatchSchema,
} from "./contact.schemas";

const STORE = "0190a000-0000-7000-8000-0000000000a1";
const issues = (result: {
	success: boolean;
	error?: { issues: { path: PropertyKey[]; message: string }[] };
}) => result.error?.issues.map((i) => [i.path.join("."), i.message]);

describe("contactInputSchema", () => {
	it("normalizes the WhatsApp, tags and notes with defaults", () => {
		expect(
			contactInputSchema.parse({
				storeId: STORE,
				name: "  João Silva ",
				whatsapp: "+55 (48) 99912-3456",
				tags: [" vip ", "VIP", "Açougue"],
				notes: "   ",
			}),
		).toEqual({
			storeId: STORE,
			name: "João Silva",
			whatsapp: "48999123456",
			consent: false,
			status: "active",
			tags: ["vip", "Açougue"],
			notes: null,
		});
	});

	it("explains each invalid field in Portuguese", () => {
		const result = contactInputSchema.safeParse({
			storeId: "x",
			name: "Jo",
			whatsapp: "4833334444",
			tags: ["x".repeat(41)],
			notes: "x".repeat(1001),
		});
		expect(issues(result)).toEqual([
			["storeId", CONTACT_MESSAGES.store],
			["name", CONTACT_MESSAGES.name],
			["whatsapp", CONTACT_MESSAGES.whatsapp],
			["tags.0", CONTACT_MESSAGES.tags],
			["notes", CONTACT_MESSAGES.notes],
		]);
	});

	it("limits the number of tags", () => {
		const tags = Array.from({ length: 21 }, (_, i) => `t${i}`);
		expect(
			issues(
				contactInputSchema.safeParse({
					storeId: STORE,
					name: "Ana Paula",
					whatsapp: "48999123456",
					tags,
				}),
			),
		).toEqual([["tags", CONTACT_MESSAGES.tags]]);
	});
});

describe("contactPatchSchema", () => {
	it("accepts partial changes and null notes", () => {
		expect(
			contactPatchSchema.parse({ notes: null, status: "inactive" }),
		).toEqual({
			notes: null,
			status: "inactive",
		});
	});
});

describe("contactBulkInputSchema", () => {
	const id = "0190a000-0000-7000-8000-000000000001";
	it("removes repeated ids", () => {
		expect(
			contactBulkInputSchema.parse({ action: "delete", contactIds: [id, id] })
				.contactIds,
		).toEqual([id]);
	});

	it("needs a list or a new list name to add to a list", () => {
		expect(
			issues(
				contactBulkInputSchema.safeParse({
					action: "add_to_list",
					contactIds: [id],
				}),
			),
		).toEqual([
			[
				"listId",
				"Selecione uma lista existente ou informe o nome da nova lista.",
			],
		]);
		expect(
			contactBulkInputSchema.safeParse({
				action: "add_to_list",
				contactIds: [id],
				newListName: "VIP",
			}).success,
		).toBe(true);
	});

	it("needs at least one contact", () => {
		expect(
			issues(
				contactBulkInputSchema.safeParse({
					action: "inactivate",
					contactIds: [],
				}),
			),
		).toEqual([["contactIds", "Selecione ao menos um contato."]]);
	});
});
