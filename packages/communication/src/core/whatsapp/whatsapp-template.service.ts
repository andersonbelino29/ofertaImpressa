import { DomainError, parse } from "@offer-hub/kernel";
import type {
	Clock,
	EventPublisher,
	UnitOfWork,
	WhatsappGateway,
} from "../ports";
import { isActive } from "./whatsapp-connection";
import {
	compileTemplateBody,
	DEFAULT_TEMPLATE_LANGUAGE,
	normalizeTemplateStatus,
	type WhatsappTemplate,
} from "./whatsapp-template";
import { whatsappTemplateInputSchema } from "./whatsapp-template.schemas";

export type WhatsappTemplateServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	gateway: WhatsappGateway;
};

export const NOT_CONNECTED = "Conecte o WhatsApp para gerenciar modelos.";

/** Message templates: written here, reviewed by Meta, sent outside the 24h window. */
export class WhatsappTemplateService {
	constructor(private readonly deps: WhatsappTemplateServiceDeps) {}

	list(organizationId: string): Promise<WhatsappTemplate[]> {
		return this.deps.uow.repos.whatsappTemplates.list(organizationId);
	}

	/** Pulls Meta's review status of every template we submitted. */
	async sync(organizationId: string): Promise<WhatsappTemplate[]> {
		const connectionId = await this.connectionId(organizationId);
		const remote = await this.deps.gateway.listTemplates(connectionId);
		const statuses = new Map(
			remote.map((item) => [
				`${item.name}:${item.language}`,
				normalizeTemplateStatus(item.status),
			]),
		);
		const now = this.deps.clock.now();
		await this.deps.uow.run(async (repos) => {
			for (const template of await repos.whatsappTemplates.list(
				organizationId,
			)) {
				const status = statuses.get(`${template.name}:${template.language}`);
				if (status && status !== template.status)
					await repos.whatsappTemplates.update(organizationId, template.id, {
						status,
						updatedAt: now,
					});
			}
		});
		return this.list(organizationId);
	}

	/** Submits the template to Meta and keeps it with the status it answers. */
	async create(
		organizationId: string,
		raw: unknown,
	): Promise<WhatsappTemplate> {
		const input = parse(whatsappTemplateInputSchema, raw);
		const language = input.language ?? DEFAULT_TEMPLATE_LANGUAGE;
		const connectionId = await this.connectionId(organizationId);
		const taken = await this.deps.uow.repos.whatsappTemplates.findByName(
			organizationId,
			input.name,
			language,
		);
		if (taken)
			throw DomainError.conflict("Já existe um modelo com este nome.", {
				field: "name",
				fix: "Escolha outro nome para o modelo.",
			});
		const compiled = compileTemplateBody(input.body);
		const remote = await this.deps.gateway.createTemplate(connectionId, {
			name: input.name,
			language,
			category: input.category === "marketing" ? "MARKETING" : "UTILITY",
			bodyText: compiled.bodyText,
			bodyExample: compiled.examples,
		});
		const now = this.deps.clock.now();
		const template = await this.deps.uow.run((repos) =>
			repos.whatsappTemplates.insert({
				organizationId,
				name: input.name,
				language,
				category: input.category,
				status: normalizeTemplateStatus(remote.status),
				body: input.body,
				variables: compiled.variables,
				createdAt: now,
				updatedAt: now,
			}),
		);
		await this.deps.events.publish(
			"whatsapp_template.created",
			organizationId,
			{
				templateId: template.id,
				name: template.name,
			},
		);
		return template;
	}

	/** Deletes it on Meta (every language of that name) when connected, and here. */
	async remove(organizationId: string, id: string): Promise<void> {
		const template = await this.deps.uow.repos.whatsappTemplates.findById(
			organizationId,
			id,
		);
		if (!template)
			throw DomainError.notFound(
				"whatsapp_template",
				id,
				"Modelo não encontrado.",
			);
		const connection =
			await this.deps.uow.repos.whatsappConnections.find(organizationId);
		if (isActive(connection))
			await this.deps.gateway.deleteTemplate(
				connection.connectionId,
				template.name,
			);
		await this.deps.uow.run((repos) =>
			repos.whatsappTemplates.delete(organizationId, id),
		);
		await this.deps.events.publish(
			"whatsapp_template.deleted",
			organizationId,
			{
				templateId: id,
				name: template.name,
			},
		);
	}

	private async connectionId(organizationId: string): Promise<string> {
		const connection =
			await this.deps.uow.repos.whatsappConnections.find(organizationId);
		if (!isActive(connection))
			throw DomainError.conflict(NOT_CONNECTED, {
				reason: "whatsapp_not_connected",
				fix: "Conecte o número em Configurações > Integrações.",
			});
		return connection.connectionId;
	}
}
