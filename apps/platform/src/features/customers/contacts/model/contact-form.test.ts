import { CONTACT_MESSAGES } from "@offer-hub/crm";
import { describe, expect, it } from "vitest";
import { contactFixture } from "../testing";
import {
	contactFormSchema,
	contactFormValues,
	emptyContactForm,
	toContactInput,
	toContactPatch,
} from "./contact-form";

describe("contact form", () => {
	it("starts empty with the store and consent", () => {
		expect(emptyContactForm("s1")).toMatchObject({
			storeId: "s1",
			status: "active",
			consent: true,
			tags: [],
		});
	});

	it("loads a contact with the masked WhatsApp", () => {
		expect(contactFormValues(contactFixture({ notes: null }))).toMatchObject({
			whatsapp: "(48) 99776-1122",
			notes: "",
			tags: ["Bebidas"],
		});
	});

	it("validates name and WhatsApp with the crm messages", () => {
		const result = contactFormSchema.safeParse({
			...emptyContactForm("s1"),
			name: "Al",
			whatsapp: "(48) 3333-4444",
		});
		expect(result.success).toBe(false);
		const messages = result.error?.issues.map((issue) => issue.message);
		expect(messages).toContain(CONTACT_MESSAGES.name);
		expect(messages).toContain(CONTACT_MESSAGES.whatsapp);
	});

	it("sends digits, normalized tags and null notes", () => {
		const values = {
			...emptyContactForm("s1"),
			name: " Ana Souza ",
			whatsapp: "(48) 99912-3456",
			tags: ["VIP", "vip", " Açougue "],
			notes: "  ",
		};
		expect(toContactPatch(values)).toEqual({
			name: "Ana Souza",
			whatsapp: "48999123456",
			status: "active",
			consent: true,
			tags: ["VIP", "Açougue"],
			notes: null,
		});
		expect(toContactInput(values).storeId).toBe("s1");
		expect(toContactPatch({ ...values, whatsapp: "x" }).whatsapp).toBe("x");
	});
});
