import type { Database } from "@offer-hub/db";
import { whatsappTemplates } from "@offer-hub/db/schema/communication";
import { DomainError } from "@offer-hub/kernel";
import { and, desc, eq } from "drizzle-orm";
import type { WhatsappTemplateRepository } from "../../core/ports";
import { toWhatsappTemplate } from "../mappers";

const inOrg = (organizationId: string) =>
	eq(whatsappTemplates.organizationId, organizationId);

export function createWhatsappTemplateRepository(
	db: Database,
): WhatsappTemplateRepository {
	return {
		async list(organizationId) {
			const rows = await db
				.select()
				.from(whatsappTemplates)
				.where(inOrg(organizationId))
				.orderBy(desc(whatsappTemplates.createdAt), desc(whatsappTemplates.id));
			return rows.map(toWhatsappTemplate);
		},

		async findById(organizationId, id) {
			const [row] = await db
				.select()
				.from(whatsappTemplates)
				.where(and(inOrg(organizationId), eq(whatsappTemplates.id, id)))
				.limit(1);
			return row ? toWhatsappTemplate(row) : null;
		},

		async findByName(organizationId, name, language) {
			const [row] = await db
				.select()
				.from(whatsappTemplates)
				.where(
					and(
						inOrg(organizationId),
						eq(whatsappTemplates.name, name),
						eq(whatsappTemplates.language, language),
					),
				)
				.limit(1);
			return row ? toWhatsappTemplate(row) : null;
		},

		async insert(template) {
			const [row] = await db
				.insert(whatsappTemplates)
				.values(template)
				.returning();
			return toWhatsappTemplate(row as typeof whatsappTemplates.$inferSelect);
		},

		async update(organizationId, id, patch) {
			const [row] = await db
				.update(whatsappTemplates)
				.set(patch)
				.where(and(inOrg(organizationId), eq(whatsappTemplates.id, id)))
				.returning();
			if (!row) throw DomainError.notFound("whatsapp_template", id);
			return toWhatsappTemplate(row);
		},

		async delete(organizationId, id) {
			await db
				.delete(whatsappTemplates)
				.where(and(inOrg(organizationId), eq(whatsappTemplates.id, id)));
		},
	};
}
