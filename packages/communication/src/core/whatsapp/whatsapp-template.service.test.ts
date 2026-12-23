import { describe, expect, it } from "bun:test";
import {
	addTemplate,
	connectWhatsapp,
	createTestCommunication,
	ORG_A,
	ORG_B,
} from "../../testing/fixtures";
import { NOT_CONNECTED } from "./whatsapp-template.service";

const input = (overrides: Record<string, unknown> = {}) => ({
	name: "quinta_da_carne",
	category: "marketing",
	body: "Olá [NOME]! Ofertas no [LOJA].",
	...overrides,
});

describe("WhatsappTemplateService.create", () => {
	it("submits the compiled body to Meta and keeps the status it answers", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const template = await t.whatsappTemplates.create(ORG_A, input());
		expect(t.gateway.created).toEqual([
			{
				connectionId: "conn-1",
				name: "quinta_da_carne",
				language: "pt_BR",
				category: "MARKETING",
				bodyText: "Olá {{1}}! Ofertas no {{2}}.",
				bodyExample: ["Maria", "Mercado Centro"],
			},
		]);
		expect(template).toMatchObject({
			organizationId: ORG_A,
			name: "quinta_da_carne",
			language: "pt_BR",
			category: "marketing",
			status: "pending",
			body: "Olá [NOME]! Ofertas no [LOJA].",
			variables: ["name", "store"],
			createdAt: t.clock.now(),
		});
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([template]);
		expect(t.events.events).toEqual([
			{
				type: "whatsapp_template.created",
				organizationId: ORG_A,
				payload: { templateId: template.id, name: "quinta_da_carne" },
			},
		]);
	});

	it("takes the status Meta answers and a custom language, utility category", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		t.gateway.createStatus = "APPROVED";
		const template = await t.whatsappTemplates.create(
			ORG_A,
			input({ category: "utility", language: "en_US", body: "Hi" }),
		);
		expect(template).toMatchObject({
			status: "approved",
			language: "en_US",
			variables: [],
		});
		expect(t.gateway.created[0]).toMatchObject({
			category: "UTILITY",
			language: "en_US",
			bodyExample: [],
		});
	});

	it("409 when the name and language already exist, without calling Meta", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		await addTemplate(t);
		await expect(
			t.whatsappTemplates.create(ORG_A, input()),
		).rejects.toMatchObject({
			code: "conflict",
			errors: [{ path: "name" }],
		});
		expect(t.gateway.created).toEqual([]);
	});

	it("409 without a connected number", async () => {
		const t = createTestCommunication();
		await expect(
			t.whatsappTemplates.create(ORG_A, input()),
		).rejects.toMatchObject({ code: "conflict", message: NOT_CONNECTED });
		await connectWhatsapp(t, ORG_A, { status: "pending", connectionId: null });
		await expect(
			t.whatsappTemplates.create(ORG_A, input()),
		).rejects.toMatchObject({ message: NOT_CONNECTED });
	});

	it.each([
		[{ name: "Quinta Da Carne" }, "name"],
		[{ name: "" }, "name"],
		[{ category: "authentication" }, "category"],
		[{ body: "" }, "body"],
		[{ body: "x".repeat(1025) }, "body"],
		[{ language: "português" }, "language"],
	])("validates the input %#", async (overrides, path) => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		await expect(
			t.whatsappTemplates.create(ORG_A, input(overrides)),
		).rejects.toMatchObject({
			errors: expect.arrayContaining([expect.objectContaining({ path })]),
		});
		expect(t.gateway.created).toEqual([]);
	});

	it("stores nothing when Meta refuses", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		t.gateway.failWith = new Error("down");
		await expect(t.whatsappTemplates.create(ORG_A, input())).rejects.toThrow(
			"down",
		);
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([]);
	});
});

describe("WhatsappTemplateService.list", () => {
	it("lists only the organization's templates", async () => {
		const t = createTestCommunication();
		const mine = await addTemplate(t, ORG_A);
		await addTemplate(t, ORG_B);
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([mine]);
	});
});

describe("WhatsappTemplateService.sync", () => {
	it("updates the review status of the templates Meta reports", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const pending = await addTemplate(t, ORG_A, {
			name: "a",
			status: "pending",
		});
		const same = await addTemplate(t, ORG_A, { name: "b", status: "approved" });
		const unknown = await addTemplate(t, ORG_A, {
			name: "c",
			status: "pending",
		});
		t.clock.advance(5000);
		t.gateway.remoteTemplates = [
			{ name: "a", language: "pt_BR", status: "APPROVED" },
			{ name: "b", language: "pt_BR", status: "APPROVED" },
			{ name: "other", language: "pt_BR", status: "REJECTED" },
		];
		const synced = await t.whatsappTemplates.sync(ORG_A);
		const byName = new Map(synced.map((x) => [x.name, x]));
		expect(byName.get("a")).toMatchObject({
			id: pending.id,
			status: "approved",
			updatedAt: t.clock.now(),
		});
		expect(byName.get("b")).toEqual(same);
		expect(byName.get("c")).toEqual(unknown);
	});

	it("409 without a connected number", async () => {
		const t = createTestCommunication();
		await expect(t.whatsappTemplates.sync(ORG_A)).rejects.toMatchObject({
			message: NOT_CONNECTED,
		});
	});
});

describe("WhatsappTemplateService.remove", () => {
	it("deletes it on Meta and here", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const template = await addTemplate(t);
		await t.whatsappTemplates.remove(ORG_A, template.id);
		expect(t.gateway.deleted).toEqual([
			{ connectionId: "conn-1", name: "quinta_da_carne" },
		]);
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([]);
		expect(t.events.events).toEqual([
			{
				type: "whatsapp_template.deleted",
				organizationId: ORG_A,
				payload: { templateId: template.id, name: "quinta_da_carne" },
			},
		]);
	});

	it("deletes only here when no number is connected", async () => {
		const t = createTestCommunication();
		const template = await addTemplate(t);
		await t.whatsappTemplates.remove(ORG_A, template.id);
		expect(t.gateway.deleted).toEqual([]);
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([]);
	});

	it("404 for an unknown template or another organization's", async () => {
		const t = createTestCommunication();
		const template = await addTemplate(t, ORG_A);
		await expect(
			t.whatsappTemplates.remove(ORG_B, template.id),
		).rejects.toMatchObject({ code: "not_found" });
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([template]);
	});

	it("keeps it when Meta fails", async () => {
		const t = createTestCommunication();
		await connectWhatsapp(t);
		const template = await addTemplate(t);
		t.gateway.failWith = new Error("down");
		await expect(
			t.whatsappTemplates.remove(ORG_A, template.id),
		).rejects.toThrow("down");
		expect(await t.whatsappTemplates.list(ORG_A)).toEqual([template]);
	});
});
