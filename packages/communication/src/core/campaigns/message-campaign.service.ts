import { DomainError, parse } from "@offer-hub/kernel";
import type {
	AudienceMember,
	CampaignCounts,
	CampaignFilter,
	CampaignSort,
	Clock,
	ContactDirectory,
	EventPublisher,
	MessageChannel,
	OutgoingMessage,
	Page,
	PageResult,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import { renderMessage } from "../welcome/welcome-message";
import { isActive } from "../whatsapp/whatsapp-connection";
import {
	isSendable,
	renderTemplate,
	templateVariableValues,
	type WhatsappTemplate,
} from "../whatsapp/whatsapp-template";
import {
	canTransition,
	isDeletable,
	isEditable,
	type MessageCampaign,
	type MessageCampaignPatch,
	type MessageCampaignStatus,
	SENDABLE_STATUSES,
	transitionError,
} from "./message-campaign";
import {
	messageCampaignInputSchema,
	messageCampaignPatchSchema,
	messageCampaignScheduleSchema,
} from "./message-campaign.schemas";

export const EMPTY_AUDIENCE =
	"Nenhum contato ativo com consentimento foi encontrado.";
export const SCHEDULE_IN_PAST = "Escolha uma data e horário no futuro.";
const STORE_FALLBACK_NAME = "nossa loja";

export type CampaignServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	contacts: ContactDirectory;
	stores: StoreLookup;
	channel: MessageChannel;
};

export type DueRun = {
	sent: {
		organizationId: string;
		campaignId: string;
		recipientsCount: number;
	}[];
	failed: { organizationId: string; campaignId: string; error: string }[];
};

const EDITABLE: readonly MessageCampaignStatus[] = ["draft", "scheduled"];
const PATCH_FIELDS = [
	"name",
	"storeId",
	"listId",
	"body",
	"templateId",
	"aiGenerated",
] as const;

/** Campanhas: draft → scheduled → sent, draft → sent, scheduled → canceled. */
export class CampaignService {
	constructor(private readonly deps: CampaignServiceDeps) {}

	async create(organizationId: string, raw: unknown): Promise<MessageCampaign> {
		const input = parse(messageCampaignInputSchema, raw);
		const storeId = input.storeId ?? null;
		await this.assertStore(organizationId, storeId);
		await this.assertTemplate(organizationId, input.templateId ?? null);
		const now = this.deps.clock.now();
		const campaign = await this.deps.uow.run((repos) =>
			repos.campaigns.insert({
				organizationId,
				name: input.name,
				storeId,
				listId: input.listId ?? null,
				body: input.body,
				templateId: input.templateId ?? null,
				aiGenerated: input.aiGenerated ?? false,
				status: "draft",
				scheduledAt: null,
				sentAt: null,
				recipientsCount: 0,
				createdAt: now,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish("message_campaign.created", organizationId, {
			campaignId: campaign.id,
			storeId,
		});
		return campaign;
	}

	/** Name, store, list and body, while the campaign is a draft or scheduled. */
	async update(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<MessageCampaign> {
		const input = parse(messageCampaignPatchSchema, raw);
		const current = await this.get(organizationId, id);
		if (!isEditable(current.status)) throw notEditable(current.status);
		const patch: MessageCampaignPatch = {};
		for (const field of PATCH_FIELDS) {
			const value = input[field];
			if (value !== undefined && value !== current[field])
				Object.assign(patch, { [field]: value });
		}
		const fields = Object.keys(patch);
		if (fields.length === 0) return current;
		if (patch.storeId) await this.assertStore(organizationId, patch.storeId);
		if (patch.templateId)
			await this.assertTemplate(organizationId, patch.templateId);
		const campaign = await this.deps.uow.run((repos) =>
			repos.campaigns.updateIfStatus(organizationId, id, EDITABLE, {
				...patch,
				updatedAt: this.deps.clock.now(),
			}),
		);
		if (!campaign) throw notEditable(current.status);
		await this.deps.events.publish("message_campaign.updated", organizationId, {
			campaignId: id,
			fields,
		});
		return campaign;
	}

	/** Schedules (or reschedules) for a moment in the future. */
	async schedule(
		organizationId: string,
		id: string,
		raw: unknown,
	): Promise<MessageCampaign> {
		const input = parse(messageCampaignScheduleSchema, raw);
		const scheduledAt = new Date(input.scheduledAt);
		const now = this.deps.clock.now();
		if (scheduledAt.getTime() <= now.getTime()) {
			throw DomainError.invalidInput(
				[{ path: "scheduledAt", message: SCHEDULE_IN_PAST, code: "past" }],
				SCHEDULE_IN_PAST,
			);
		}
		const current = await this.get(organizationId, id);
		if (!canTransition(current.status, "scheduled"))
			throw transitionError(current.status, "scheduled");
		const campaign = await this.deps.uow.run((repos) =>
			repos.campaigns.updateIfStatus(organizationId, id, EDITABLE, {
				status: "scheduled",
				scheduledAt,
				updatedAt: now,
			}),
		);
		if (!campaign) throw transitionError(current.status, "scheduled");
		await this.deps.events.publish(
			"message_campaign.scheduled",
			organizationId,
			{ campaignId: id, scheduledAt: scheduledAt.toISOString() },
		);
		return campaign;
	}

	async cancel(organizationId: string, id: string): Promise<MessageCampaign> {
		const current = await this.get(organizationId, id);
		if (!canTransition(current.status, "canceled"))
			throw transitionError(current.status, "canceled");
		const campaign = await this.deps.uow.run((repos) =>
			repos.campaigns.updateIfStatus(organizationId, id, ["scheduled"], {
				status: "canceled",
				updatedAt: this.deps.clock.now(),
			}),
		);
		if (!campaign) throw transitionError(current.status, "canceled");
		await this.deps.events.publish(
			"message_campaign.canceled",
			organizationId,
			{ campaignId: id },
		);
		return campaign;
	}

	/**
	 * Sends to the audience (active contacts with consent of the store/list)
	 * through the channel; 409 `empty_audience` when nobody would receive it.
	 */
	async sendNow(organizationId: string, id: string): Promise<MessageCampaign> {
		const current = await this.get(organizationId, id);
		if (!canTransition(current.status, "sent"))
			throw transitionError(current.status, "sent");
		const sent = await this.deliver(current, SENDABLE_STATUSES, false);
		if (!sent) throw transitionError(current.status, "sent");
		return sent;
	}

	/**
	 * Sends every due scheduled campaign of every organization. Safe to run
	 * concurrently and repeatedly: a campaign leaves `scheduled` once, so it is
	 * sent once. A campaign without audience is closed with 0 recipients.
	 */
	async processDue(
		now: Date = this.deps.clock.now(),
		limit = 100,
	): Promise<DueRun> {
		const run: DueRun = { sent: [], failed: [] };
		const due = await this.deps.uow.repos.campaigns.listDue(now, limit);
		for (const campaign of due) {
			const ids = {
				organizationId: campaign.organizationId,
				campaignId: campaign.id,
			};
			try {
				const sent = await this.deliver(campaign, ["scheduled"], true);
				if (sent)
					run.sent.push({ ...ids, recipientsCount: sent.recipientsCount });
			} catch (error) {
				run.failed.push({
					...ids,
					error: error instanceof Error ? error.message : String(error),
				});
			}
		}
		return run;
	}

	/** Only drafts and canceled campaigns. */
	async delete(organizationId: string, id: string): Promise<void> {
		const current = await this.get(organizationId, id);
		if (!isDeletable(current.status)) {
			throw DomainError.conflict(
				"Só é possível excluir campanhas em rascunho ou canceladas.",
				{
					reason: "not_deletable",
					fix: "Campanhas agendadas precisam ser canceladas antes; enviadas ficam no histórico.",
					details: { status: current.status },
				},
			);
		}
		await this.deps.uow.run((repos) =>
			repos.campaigns.delete(organizationId, id),
		);
		await this.deps.events.publish("message_campaign.deleted", organizationId, {
			campaignId: id,
		});
	}

	async get(organizationId: string, id: string): Promise<MessageCampaign> {
		const campaign = await this.deps.uow.repos.campaigns.findById(
			organizationId,
			id,
		);
		if (!campaign)
			throw DomainError.notFound(
				"message_campaign",
				id,
				"Campanha não encontrada.",
			);
		return campaign;
	}

	list(
		organizationId: string,
		filter: CampaignFilter,
		sort: CampaignSort,
		page: Page,
	): Promise<PageResult<MessageCampaign>> {
		return this.deps.uow.repos.campaigns.list(
			organizationId,
			filter,
			sort,
			page,
		);
	}

	summary(organizationId: string): Promise<CampaignCounts> {
		return this.deps.uow.repos.campaigns.counts(organizationId);
	}

	/** `null` when the campaign left `from` meanwhile (already sent elsewhere). */
	private async deliver(
		campaign: MessageCampaign,
		from: readonly MessageCampaignStatus[],
		allowEmpty: boolean,
	): Promise<MessageCampaign | null> {
		const { organizationId, id } = campaign;
		const template = await this.templateToSend(campaign);
		const audience = await this.deps.contacts.audience(organizationId, {
			storeId: campaign.storeId,
			listId: campaign.listId,
		});
		if (audience.length === 0 && !allowEmpty) {
			throw new DomainError("empty_audience", EMPTY_AUDIENCE, {
				status: 409,
				fix: "Confira a loja e a lista da campanha: só recebem contatos ativos que autorizaram o envio.",
			});
		}
		const names = await this.storeNames(organizationId, audience);
		const outgoing = audience.map((member): OutgoingMessage => {
			const recipient = {
				name: member.name,
				storeName: names.get(member.storeId) ?? STORE_FALLBACK_NAME,
			};
			const base = { contactId: member.contactId, whatsapp: member.whatsapp };
			if (!template)
				return { ...base, body: renderMessage(campaign.body, recipient) };
			return {
				...base,
				body: renderTemplate(template, recipient),
				template: {
					name: template.name,
					language: template.language,
					variables: templateVariableValues(template.variables, recipient),
				},
			};
		});
		const now = this.deps.clock.now();
		const sent = await this.deps.uow.run(async (repos) => {
			const claimed = await repos.campaigns.updateIfStatus(
				organizationId,
				id,
				from,
				{
					status: "sent",
					sentAt: now,
					recipientsCount: audience.length,
					updatedAt: now,
				},
			);
			if (!claimed || audience.length === 0) return claimed;
			const results = await this.deps.channel.deliver(organizationId, outgoing);
			await repos.messages.insertMany(
				audience.map((member, i) => ({
					organizationId,
					contactId: member.contactId,
					storeId: member.storeId,
					direction: "outbound" as const,
					kind: "campaign" as const,
					campaignId: id,
					body: outgoing[i]?.body ?? campaign.body,
					status: results[i]?.status ?? ("failed" as const),
					aiGenerated: campaign.aiGenerated,
					externalId: results[i]?.externalId ?? null,
					createdAt: now,
				})),
			);
			return claimed;
		});
		if (!sent) return null;
		if (audience.length > 0)
			await this.deps.contacts.touchLastMessage(
				organizationId,
				audience.map((member) => member.contactId),
				now,
			);
		await this.deps.events.publish("message_campaign.sent", organizationId, {
			campaignId: id,
			recipientsCount: sent.recipientsCount,
		});
		return sent;
	}

	/**
	 * On WhatsApp every recipient gets an approved template (the free-text
	 * window is per customer); on the simulator the body is sent as is (`null`).
	 */
	private async templateToSend(
		campaign: MessageCampaign,
	): Promise<WhatsappTemplate | null> {
		const { repos } = this.deps.uow;
		const connection = await repos.whatsappConnections.find(
			campaign.organizationId,
		);
		if (!isActive(connection)) return null;
		const template = campaign.templateId
			? await repos.whatsappTemplates.findById(
					campaign.organizationId,
					campaign.templateId,
				)
			: null;
		if (!template)
			throw DomainError.conflict(
				"Escolha um modelo aprovado para enviar pelo WhatsApp.",
				{
					reason: "template_required",
					fix: "Edite a campanha e selecione um modelo de mensagem aprovado pela Meta.",
				},
			);
		if (!isSendable(template))
			throw DomainError.conflict("Este modelo ainda não foi aprovado.", {
				reason: "template_not_approved",
				fix: "Aguarde a aprovação da Meta ou escolha outro modelo aprovado.",
				details: { status: template.status },
			});
		return template;
	}

	/** Store names for `[LOJA]` (a fallback when the store no longer exists). */
	private async storeNames(
		organizationId: string,
		audience: AudienceMember[],
	): Promise<Map<string, string>> {
		const storeIds = [...new Set(audience.map((member) => member.storeId))];
		const names = new Map<string, string>();
		for (const storeId of storeIds) {
			const store = await this.deps.stores.findStore(organizationId, storeId);
			names.set(storeId, store?.name ?? STORE_FALLBACK_NAME);
		}
		return names;
	}

	private async assertTemplate(
		organizationId: string,
		templateId: string | null,
	) {
		if (!templateId) return;
		const found = await this.deps.uow.repos.whatsappTemplates.findById(
			organizationId,
			templateId,
		);
		if (!found)
			throw DomainError.invalidInput([
				{
					path: "templateId",
					message: "Modelo não encontrado.",
					code: "not_found",
				},
			]);
	}

	private async assertStore(organizationId: string, storeId: string | null) {
		if (!storeId) return;
		if (!(await this.deps.stores.findStore(organizationId, storeId))) {
			throw DomainError.invalidInput([
				{ path: "storeId", message: "Loja não encontrada.", code: "not_found" },
			]);
		}
	}
}

function notEditable(status: MessageCampaignStatus): DomainError {
	return DomainError.conflict(
		"Só é possível editar campanhas em rascunho ou agendadas.",
		{ reason: "not_editable", details: { status } },
	);
}
