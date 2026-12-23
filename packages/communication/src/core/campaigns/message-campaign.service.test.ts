import { describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import {
	addTemplate,
	campaignInput,
	connectWhatsapp,
	createTestCommunication,
	LIST_A,
	ORG_A,
	ORG_B,
	STORE_A,
	STORE_A2,
	STORE_B,
	type TestCommunication,
} from "../../testing/fixtures";
import { EMPTY_AUDIENCE, SCHEDULE_IN_PAST } from "./message-campaign.service";

const HOUR = 3_600_000;
const later = (t: TestCommunication, ms = HOUR) =>
	new Date(t.clock.now().getTime() + ms).toISOString();

function withAudience() {
	const t = createTestCommunication();
	const ana = t.contacts.add(ORG_A, {
		storeId: STORE_A,
		name: "Ana",
		listIds: [LIST_A],
	});
	const bia = t.contacts.add(ORG_A, { storeId: STORE_A, name: "Bia" });
	const caio = t.contacts.add(ORG_A, { storeId: STORE_A2, name: "Caio" });
	t.contacts.add(ORG_A, { storeId: STORE_A, name: "Inativo", active: false });
	t.contacts.add(ORG_A, {
		storeId: STORE_A,
		name: "Sem consentimento",
		consent: false,
	});
	t.contacts.add(ORG_B, { storeId: STORE_B, name: "Outra conta" });
	return { t, ana, bia, caio };
}

/** Makes the next compare-and-set lose the race (someone else changed the status). */
function loseNextRace(t: TestCommunication) {
	const repo = t.uow.repos.campaigns;
	const original = repo.updateIfStatus;
	repo.updateIfStatus = async () => {
		repo.updateIfStatus = original;
		return null;
	};
}

describe("CampaignService.create", () => {
	it("creates a draft and announces it", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ listId: LIST_A }),
		);
		expect(campaign).toMatchObject({
			organizationId: ORG_A,
			name: "Quinta da Carne",
			storeId: STORE_A,
			listId: LIST_A,
			status: "draft",
			aiGenerated: false,
			scheduledAt: null,
			sentAt: null,
			recipientsCount: 0,
		});
		expect(t.events.events).toEqual([
			{
				type: "message_campaign.created",
				organizationId: ORG_A,
				payload: { campaignId: campaign.id, storeId: STORE_A },
			},
		]);
	});

	it("all stores when storeId is absent; keeps the AI flag", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ storeId: undefined, aiGenerated: true }),
		);
		expect(campaign).toMatchObject({
			storeId: null,
			listId: null,
			aiGenerated: true,
		});
	});

	it.each([
		[{ name: " " }, "name"],
		[{ body: "" }, "body"],
	])("requires name and message %#", async (overrides, path) => {
		const t = createTestCommunication();
		await expect(
			t.campaigns.create(ORG_A, campaignInput(overrides)),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [{ path, message: "Informe nome e mensagem da campanha." }],
		});
	});

	it("rejects another organization's store on the storeId field", async () => {
		const t = createTestCommunication();
		await expect(
			t.campaigns.create(ORG_A, campaignInput({ storeId: STORE_B })),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [
				{ path: "storeId", message: "Loja não encontrada.", code: "not_found" },
			],
		});
		expect(t.uow.state.campaigns.size).toBe(0);
	});
});

describe("CampaignService.update", () => {
	it("changes only what differs, while draft or scheduled", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		t.clock.advance();
		const same = await t.campaigns.update(ORG_A, campaign.id, {
			name: "Quinta da Carne",
		});
		expect(same).toEqual(campaign);
		const updated = await t.campaigns.update(ORG_A, campaign.id, {
			name: "Sexta do Peixe",
			storeId: null,
			listId: LIST_A,
		});
		expect(updated).toMatchObject({
			name: "Sexta do Peixe",
			storeId: null,
			listId: LIST_A,
			updatedAt: t.clock.now(),
		});
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		const rescheduled = await t.campaigns.update(ORG_A, campaign.id, {
			storeId: STORE_A2,
			body: "Novo texto",
		});
		expect(rescheduled).toMatchObject({
			status: "scheduled",
			storeId: STORE_A2,
			body: "Novo texto",
		});
		expect(t.events.types()).toContain("message_campaign.updated");
		expect(t.events.events.at(-1)?.payload).toEqual({
			campaignId: campaign.id,
			fields: ["storeId", "body"],
		});
	});

	it("409 not_editable for a sent campaign or when it was sent meanwhile", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		loseNextRace(t);
		await expect(
			t.campaigns.update(ORG_A, campaign.id, { name: "Outro" }),
		).rejects.toMatchObject({
			code: "conflict",
			errors: undefined,
			details: { status: "draft" },
		});
		await t.campaigns.sendNow(ORG_A, campaign.id);
		await expect(
			t.campaigns.update(ORG_A, campaign.id, { name: "Outro" }),
		).rejects.toMatchObject({
			code: "conflict",
			status: 409,
			message: "Só é possível editar campanhas em rascunho ou agendadas.",
		});
	});

	it("validates the store and the input", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(
			t.campaigns.update(ORG_A, campaign.id, { storeId: STORE_B }),
		).rejects.toMatchObject({ errors: [{ path: "storeId" }] });
		await expect(
			t.campaigns.update(ORG_A, campaign.id, { body: "x".repeat(4097) }),
		).rejects.toMatchObject({
			errors: [
				{ path: "body", message: "Use até 4.096 caracteres na mensagem." },
			],
		});
		await expect(
			t.campaigns.update(ORG_B, campaign.id, { name: "x" }),
		).rejects.toMatchObject({
			code: "not_found",
		});
	});
});

describe("CampaignService.schedule and cancel", () => {
	it("schedules in the future, reschedules, then cancels", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		const at = later(t);
		const scheduled = await t.campaigns.schedule(ORG_A, campaign.id, {
			scheduledAt: at,
		});
		expect(scheduled).toMatchObject({
			status: "scheduled",
			scheduledAt: new Date(at),
		});
		const again = await t.campaigns.schedule(ORG_A, campaign.id, {
			scheduledAt: later(t, 2 * HOUR),
		});
		expect(again.scheduledAt).toEqual(new Date(later(t, 2 * HOUR)));
		const canceled = await t.campaigns.cancel(ORG_A, campaign.id);
		expect(canceled.status).toBe("canceled");
		expect(t.events.types()).toEqual([
			"message_campaign.created",
			"message_campaign.scheduled",
			"message_campaign.scheduled",
			"message_campaign.canceled",
		]);
		expect(t.events.events[1]?.payload).toEqual({
			campaignId: campaign.id,
			scheduledAt: at,
		});
	});

	it("requires a date in the future", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(
			t.campaigns.schedule(ORG_A, campaign.id, {}),
		).rejects.toMatchObject({
			errors: [
				{
					path: "scheduledAt",
					message: "Escolha data e horário para o agendamento.",
				},
			],
		});
		await expect(
			t.campaigns.schedule(ORG_A, campaign.id, {
				scheduledAt: t.clock.now().toISOString(),
			}),
		).rejects.toMatchObject({
			code: "invalid_input",
			errors: [
				{ path: "scheduledAt", message: SCHEDULE_IN_PAST, code: "past" },
			],
		});
	});

	it("refuses to schedule a canceled campaign, or when it changed meanwhile", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		loseNextRace(t);
		await expect(
			t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) }),
		).rejects.toMatchObject({ code: "invalid_transition" });
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		await t.campaigns.cancel(ORG_A, campaign.id);
		await expect(
			t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) }),
		).rejects.toMatchObject({
			code: "invalid_transition",
			status: 409,
			details: { from: "canceled", to: "scheduled" },
		});
	});

	it("cancels only scheduled campaigns", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(t.campaigns.cancel(ORG_A, campaign.id)).rejects.toMatchObject({
			code: "invalid_transition",
			message: "Só é possível cancelar campanhas agendadas.",
		});
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		loseNextRace(t);
		await expect(t.campaigns.cancel(ORG_A, campaign.id)).rejects.toMatchObject({
			code: "invalid_transition",
		});
	});
});

describe("CampaignService.sendNow", () => {
	it("sends to the store's active contacts with consent and records the messages", async () => {
		const { t, ana, bia, caio } = withAudience();
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ aiGenerated: true }),
		);
		t.clock.advance();
		const sent = await t.campaigns.sendNow(ORG_A, campaign.id);
		expect(sent).toMatchObject({
			status: "sent",
			sentAt: t.clock.now(),
			recipientsCount: 2,
		});
		expect(t.contacts.audienceQueries).toEqual([
			{ storeId: STORE_A, listId: null },
		]);
		expect(t.channel.sentBodies()).toEqual([
			"Olá Ana! *Quinta da Carne* no Mercado Centro 🥩 Venha conferir!",
			"Olá Bia! *Quinta da Carne* no Mercado Centro 🥩 Venha conferir!",
		]);
		const messages = [...t.uow.state.messages.values()];
		expect(messages).toHaveLength(2);
		expect(messages[0]).toMatchObject({
			contactId: ana.contactId,
			storeId: STORE_A,
			direction: "outbound",
			kind: "campaign",
			campaignId: campaign.id,
			status: "sent",
			aiGenerated: true,
		});
		expect(ana.lastMessageAt).toEqual(t.clock.now());
		expect(bia.lastMessageAt).toEqual(t.clock.now());
		expect(caio.lastMessageAt).toBeNull();
		expect(t.events.events.at(-1)).toEqual({
			type: "message_campaign.sent",
			organizationId: ORG_A,
			payload: { campaignId: campaign.id, recipientsCount: 2 },
		});
	});

	it("all stores and a list narrow the audience; unknown store names fall back", async () => {
		const { t, ana } = withAudience();
		t.contacts.add(ORG_A, { storeId: randomUUIDv7(), name: "Loja apagada" });
		const all = await t.campaigns.create(
			ORG_A,
			campaignInput({ storeId: null, body: "[NOME] · [LOJA]" }),
		);
		expect((await t.campaigns.sendNow(ORG_A, all.id)).recipientsCount).toBe(4);
		expect(t.channel.sentBodies()).toEqual([
			"Ana · Mercado Centro",
			"Bia · Mercado Centro",
			"Caio · Mercado Bairro",
			"Loja apagada · nossa loja",
		]);
		const list = await t.campaigns.create(
			ORG_A,
			campaignInput({ storeId: null, listId: LIST_A }),
		);
		await t.campaigns.sendNow(ORG_A, list.id);
		expect(
			t.channel.deliveries.at(-1)?.messages.map((m) => m.contactId),
		).toEqual([ana.contactId]);
	});

	it("records the channel's status for each message", async () => {
		const { t } = withAudience();
		t.channel.status = "failed";
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.sendNow(ORG_A, campaign.id);
		expect([...t.uow.state.messages.values()].map((m) => m.status)).toEqual([
			"failed",
			"failed",
		]);
	});

	it("409 empty_audience and nothing changes when nobody would receive it", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toMatchObject(
			{
				code: "empty_audience",
				status: 409,
				message: EMPTY_AUDIENCE,
			},
		);
		expect((await t.campaigns.get(ORG_A, campaign.id)).status).toBe("draft");
		expect(t.events.types()).toEqual(["message_campaign.created"]);
	});

	it("sends a campaign once: a second send is refused", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.sendNow(ORG_A, campaign.id);
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toMatchObject(
			{
				code: "invalid_transition",
				details: { from: "sent", to: "sent" },
			},
		);
		const other = await t.campaigns.create(ORG_A, campaignInput());
		loseNextRace(t);
		await expect(t.campaigns.sendNow(ORG_A, other.id)).rejects.toMatchObject({
			code: "invalid_transition",
		});
		expect(t.uow.state.messages.size).toBe(2);
	});

	it("rolls back the status when the channel fails", async () => {
		const { t } = withAudience();
		t.channel.failWith = new Error("canal fora do ar");
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toThrow(
			"canal fora do ar",
		);
		expect((await t.campaigns.get(ORG_A, campaign.id)).status).toBe("draft");
		expect(t.uow.state.messages.size).toBe(0);
	});

	it("404 for another organization's campaign", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(t.campaigns.sendNow(ORG_B, campaign.id)).rejects.toMatchObject(
			{
				code: "not_found",
				details: { entity: "message_campaign" },
			},
		);
	});
});

describe("CampaignService.processDue", () => {
	it("sends due scheduled campaigns of every organization, once", async () => {
		const { t } = withAudience();
		const due = await t.campaigns.create(ORG_A, campaignInput());
		const future = await t.campaigns.create(
			ORG_A,
			campaignInput({ name: "Depois" }),
		);
		const otherOrg = await t.campaigns.create(
			ORG_B,
			campaignInput({ storeId: STORE_B }),
		);
		await t.campaigns.schedule(ORG_A, due.id, { scheduledAt: later(t, HOUR) });
		await t.campaigns.schedule(ORG_A, future.id, {
			scheduledAt: later(t, 3 * HOUR),
		});
		await t.campaigns.schedule(ORG_B, otherOrg.id, {
			scheduledAt: later(t, HOUR / 2),
		});

		expect(await t.campaigns.processDue()).toEqual({ sent: [], failed: [] });
		const at = new Date(later(t, 2 * HOUR));
		t.clock.advance(2 * HOUR);
		const run = await t.campaigns.processDue();
		expect(run).toEqual({
			sent: [
				{ organizationId: ORG_B, campaignId: otherOrg.id, recipientsCount: 1 },
				{ organizationId: ORG_A, campaignId: due.id, recipientsCount: 2 },
			],
			failed: [],
		});
		expect((await t.campaigns.get(ORG_A, due.id)).sentAt).toEqual(at);
		expect((await t.campaigns.get(ORG_A, future.id)).status).toBe("scheduled");

		expect(await t.campaigns.processDue(at)).toEqual({ sent: [], failed: [] });
		expect(t.uow.state.messages.size).toBe(3);
	});

	it("is safe to run concurrently: each campaign is sent once", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		const now = new Date(later(t, 2 * HOUR));
		const runs = await Promise.all([
			t.campaigns.processDue(now),
			t.campaigns.processDue(now),
			t.campaigns.processDue(now),
		]);
		expect(runs.flatMap((r) => r.sent)).toHaveLength(1);
		expect(t.uow.state.messages.size).toBe(2);
		expect(
			t.events.types().filter((type) => type === "message_campaign.sent"),
		).toHaveLength(1);
	});

	it("closes a due campaign without audience with 0 recipients", async () => {
		const t = createTestCommunication();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		const run = await t.campaigns.processDue(new Date(later(t, 2 * HOUR)));
		expect(run.sent).toEqual([
			{ organizationId: ORG_A, campaignId: campaign.id, recipientsCount: 0 },
		]);
		expect(t.channel.deliveries).toEqual([]);
		expect((await t.campaigns.get(ORG_A, campaign.id)).status).toBe("sent");
	});

	it("reports a failing campaign and keeps it scheduled for the next run", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		const now = new Date(later(t, 2 * HOUR));
		t.channel.failWith = new Error("canal fora do ar");
		expect(await t.campaigns.processDue(now)).toEqual({
			sent: [],
			failed: [
				{
					organizationId: ORG_A,
					campaignId: campaign.id,
					error: "canal fora do ar",
				},
			],
		});
		expect((await t.campaigns.get(ORG_A, campaign.id)).status).toBe(
			"scheduled",
		);
		t.channel.failWith = null;
		expect((await t.campaigns.processDue(now)).sent).toHaveLength(1);
	});

	it("reports non-Error failures as text", async () => {
		const { t } = withAudience();
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.schedule(ORG_A, campaign.id, { scheduledAt: later(t) });
		t.contacts.audience = () => Promise.reject("crm indisponível");
		const run = await t.campaigns.processDue(new Date(later(t, 2 * HOUR)));
		expect(run.failed[0]?.error).toBe("crm indisponível");
	});
});

describe("CampaignService.delete, list and summary", () => {
	it("deletes drafts and canceled campaigns only", async () => {
		const { t } = withAudience();
		const draft = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.delete(ORG_A, draft.id);
		await expect(t.campaigns.get(ORG_A, draft.id)).rejects.toMatchObject({
			code: "not_found",
		});
		const scheduled = await t.campaigns.create(ORG_A, campaignInput());
		await t.campaigns.schedule(ORG_A, scheduled.id, { scheduledAt: later(t) });
		await expect(t.campaigns.delete(ORG_A, scheduled.id)).rejects.toMatchObject(
			{
				code: "conflict",
				status: 409,
				message: "Só é possível excluir campanhas em rascunho ou canceladas.",
				details: { status: "scheduled" },
			},
		);
		await t.campaigns.cancel(ORG_A, scheduled.id);
		await t.campaigns.delete(ORG_A, scheduled.id);
		expect(
			t.events.types().filter((type) => type === "message_campaign.deleted"),
		).toHaveLength(2);
	});

	it("lists with filters and summarizes per status", async () => {
		const { t } = withAudience();
		const a = await t.campaigns.create(
			ORG_A,
			campaignInput({ name: "Quinta da Carne" }),
		);
		t.clock.advance();
		await t.campaigns.create(ORG_A, campaignInput({ name: "Sexta do Peixe" }));
		await t.campaigns.sendNow(ORG_A, a.id);
		const page = await t.campaigns.list(
			ORG_A,
			{ status: ["sent"] },
			{ field: "createdAt", direction: "desc" },
			{ limit: 10 },
		);
		expect(page.items.map((c) => c.id)).toEqual([a.id]);
		expect(await t.campaigns.summary(ORG_A)).toEqual({
			draft: 1,
			scheduled: 0,
			sent: 1,
			canceled: 0,
			messagesSent: 2,
		});
	});
});

describe("campaigns with WhatsApp templates", () => {
	it("keeps the chosen template on create and update, only of the organization", async () => {
		const { t } = withAudience();
		const template = await addTemplate(t);
		const foreign = await addTemplate(t, ORG_B);
		const created = await t.campaigns.create(
			ORG_A,
			campaignInput({ templateId: template.id }),
		);
		expect(created.templateId).toBe(template.id);
		const other = await addTemplate(t, ORG_A, { name: "outra" });
		expect(
			(await t.campaigns.update(ORG_A, created.id, { templateId: other.id }))
				.templateId,
		).toBe(other.id);
		for (const templateId of [randomUUIDv7(), foreign.id]) {
			await expect(
				t.campaigns.create(ORG_A, campaignInput({ templateId })),
			).rejects.toMatchObject({ errors: [{ path: "templateId" }] });
			await expect(
				t.campaigns.update(ORG_A, created.id, { templateId }),
			).rejects.toMatchObject({ errors: [{ path: "templateId" }] });
		}
	});

	it("sends each recipient the approved template with their own values", async () => {
		const { t, ana, caio } = withAudience();
		await connectWhatsapp(t);
		const template = await addTemplate(t);
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ storeId: null, templateId: template.id }),
		);
		await t.campaigns.sendNow(ORG_A, campaign.id);
		const sent = t.channel.deliveries[0]?.messages ?? [];
		expect(sent).toHaveLength(3);
		expect(sent.find((m) => m.contactId === ana.contactId)).toMatchObject({
			body: "Olá Ana! Ofertas no Mercado Centro.",
			template: {
				name: "quinta_da_carne",
				language: "pt_BR",
				variables: ["Ana", "Mercado Centro"],
			},
		});
		expect(sent.find((m) => m.contactId === caio.contactId)?.template).toEqual({
			name: "quinta_da_carne",
			language: "pt_BR",
			variables: ["Caio", "Mercado Bairro"],
		});
		const stored = [...t.uow.state.messages.values()];
		expect(stored.map((m) => m.externalId).sort()).toEqual([
			"fake-1",
			"fake-2",
			"fake-3",
		]);
		expect(stored.every((m) => m.status === "sent")).toBe(true);
	});

	it("records a recipient the channel failed as failed", async () => {
		const { t } = withAudience();
		await connectWhatsapp(t);
		const template = await addTemplate(t);
		t.channel.status = "failed";
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ templateId: template.id }),
		);
		await t.campaigns.sendNow(ORG_A, campaign.id);
		expect([...t.uow.state.messages.values()].map((m) => m.status)).toEqual([
			"failed",
			"failed",
		]);
	});

	it("409 on WhatsApp without a template, delivering nothing", async () => {
		const { t } = withAudience();
		await connectWhatsapp(t);
		const campaign = await t.campaigns.create(ORG_A, campaignInput());
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toMatchObject(
			{ code: "conflict" },
		);
		expect(t.channel.deliveries).toEqual([]);
		expect((await t.campaigns.get(ORG_A, campaign.id)).status).toBe("draft");
	});

	it("409 on WhatsApp when the template is gone or not approved", async () => {
		const { t } = withAudience();
		await connectWhatsapp(t);
		const template = await addTemplate(t, ORG_A, { status: "rejected" });
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ templateId: template.id }),
		);
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toMatchObject(
			{
				code: "conflict",
				details: { status: "rejected" },
			},
		);
		await t.whatsappTemplates.remove(ORG_A, template.id);
		await expect(t.campaigns.sendNow(ORG_A, campaign.id)).rejects.toMatchObject(
			{ code: "conflict" },
		);
		expect(t.channel.deliveries).toEqual([]);
	});

	it("simulator: sends the campaign body as is, whatever the template status", async () => {
		const { t, ana } = withAudience();
		const template = await addTemplate(t, ORG_A, { status: "pending" });
		const campaign = await t.campaigns.create(
			ORG_A,
			campaignInput({ templateId: template.id }),
		);
		await t.campaigns.sendNow(ORG_A, campaign.id);
		const sent = t.channel.deliveries[0]?.messages ?? [];
		expect(sent.every((m) => m.template === undefined)).toBe(true);
		expect(sent.find((m) => m.contactId === ana.contactId)?.body).toContain(
			"Olá Ana!",
		);
	});
});
