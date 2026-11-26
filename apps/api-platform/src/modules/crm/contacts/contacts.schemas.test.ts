import { describe, expect, it } from "bun:test";
import type { ContactExportRow } from "@offer-hub/crm";
import {
	contactFilterOf,
	contactListQuerySchema,
	toContactCsvRow,
	toContactResponse,
} from "./contacts.schemas";

const at = new Date("2026-11-10T12:00:00.000Z");
const contact: ContactExportRow = {
	id: "0190a000-0000-7000-8000-000000000001",
	organizationId: "0190a000-0000-7000-8000-00000000000a",
	storeId: "0190a000-0000-7000-8000-0000000000a1",
	name: "=Ana",
	whatsapp: "48999123456",
	consent: false,
	consentAt: null,
	source: "simulation",
	status: "active",
	tags: ["vip", "padaria"],
	notes: null,
	lastMessageAt: at,
	deletedAt: null,
	createdAt: at,
	updatedAt: at,
	storeName: null,
};

describe("contacts HTTP schemas", () => {
	it("maps the query to the service filter", () => {
		const query = contactListQuerySchema.parse({
			tab: "new",
			storeId:
				"0190a000-0000-7000-8000-0000000000a1,0190a000-0000-7000-8000-0000000000a2",
			search: "",
		});
		expect(contactFilterOf(query)).toEqual({
			tab: "new",
			storeIds: [
				"0190a000-0000-7000-8000-0000000000a1",
				"0190a000-0000-7000-8000-0000000000a2",
			],
			search: undefined,
			listId: undefined,
			excludeListId: undefined,
		});
	});

	it("serializes dates and drops the organization", () => {
		const response = toContactResponse(contact, false);
		expect(response).not.toHaveProperty("organizationId");
		expect(response).toMatchObject({
			consentAt: null,
			lastMessageAt: at.toISOString(),
			isNew: false,
		});
	});

	it("builds the CSV row with labels and the masked number", () => {
		expect(toContactCsvRow(contact)).toEqual([
			"=Ana",
			"(48) 99912-3456",
			null,
			"Simulação Totem",
			"Ativo",
			"Não",
			"vip, padaria",
			null,
			at.toISOString(),
			at.toISOString(),
		]);
	});
});
