import { DomainError, parse } from "@offer-hub/kernel";
import { z } from "zod";
import { mergeTags } from "../contacts/contact";
import { CONTACT_MESSAGES } from "../contacts/contact.schemas";
import type {
	Clock,
	ContactSheetReader,
	EventPublisher,
	SheetFile,
	StoreLookup,
	UnitOfWork,
} from "../ports";
import {
	CONTACT_IMPORT_MAX_BYTES,
	CONTACT_IMPORT_MAX_ROWS,
	CONTACT_IMPORT_MESSAGES,
	hasFileExtension,
	hasRequiredColumns,
	parseContactRows,
	type SkippedRow,
} from "./contact-import";

export type ContactImportServiceDeps = {
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	stores: StoreLookup;
	sheets: ContactSheetReader;
};

export type ContactImportResult = {
	imported: number;
	updated: number;
	skipped: SkippedRow[];
};

const importInputSchema = z.object({
	storeId: z.uuid({ message: CONTACT_MESSAGES.store }),
});

const fileError = (message: string, code: string) =>
	DomainError.invalidInput([{ path: "file", message, code }]);

export class ContactImportService {
	constructor(private readonly deps: ContactImportServiceDeps) {}

	/**
	 * Spreadsheet (`NOME | WHATSAPP | TAGS`) → contacts of one store. Numbers
	 * already in the store are updated (tags merged, consent given) instead of
	 * duplicated; new ones get source `import` and consent.
	 */
	async import(
		organizationId: string,
		raw: { storeId: unknown },
		file: SheetFile,
	): Promise<ContactImportResult> {
		const { storeId } = parse(importInputSchema, raw);
		if (!hasFileExtension(file.name))
			throw fileError(CONTACT_IMPORT_MESSAGES.file, "type");
		if (file.bytes.byteLength > CONTACT_IMPORT_MAX_BYTES)
			throw fileError(CONTACT_IMPORT_MESSAGES.tooLarge, "too_large");
		const store = await this.deps.stores.findStore(organizationId, storeId);
		if (store?.status !== "active") {
			throw DomainError.invalidInput([
				{ path: "storeId", message: CONTACT_MESSAGES.store, code: "inactive" },
			]);
		}

		const sheet = await this.deps.sheets.read(file);
		if (!hasRequiredColumns(sheet.headers))
			throw fileError(CONTACT_IMPORT_MESSAGES.columns, "columns");
		if (sheet.rows.length > CONTACT_IMPORT_MAX_ROWS)
			throw fileError(CONTACT_IMPORT_MESSAGES.tooManyRows, "too_many_rows");
		const { valid, skipped } = parseContactRows(sheet.rows);
		if (valid.length === 0 && skipped.length === 0)
			throw fileError(CONTACT_IMPORT_MESSAGES.empty, "empty");

		const now = this.deps.clock.now();
		const { imported, updated } = await this.deps.uow.run(async (repos) => {
			const existing = new Map(
				(
					await repos.contacts.findManyByWhatsapp(
						organizationId,
						storeId,
						valid.map((row) => row.whatsapp),
					)
				).map((contact) => [contact.whatsapp, contact]),
			);
			let imported = 0;
			let updated = 0;
			for (const row of valid) {
				const current = existing.get(row.whatsapp);
				if (current) {
					await repos.contacts.update(organizationId, current.id, {
						tags: mergeTags(current.tags, row.tags),
						consent: true,
						consentAt: current.consentAt ?? now,
						updatedAt: now,
					});
					updated++;
					continue;
				}
				await repos.contacts.insert({
					organizationId,
					storeId,
					name: row.name,
					whatsapp: row.whatsapp,
					consent: true,
					consentAt: now,
					source: "import",
					status: "active",
					tags: row.tags,
					notes: null,
					lastMessageAt: null,
					deletedAt: null,
					createdAt: now,
					updatedAt: now,
				});
				imported++;
			}
			return { imported, updated };
		});

		await this.deps.events.publish("contact.imported", organizationId, {
			storeId,
			imported,
			updated,
			skipped: skipped.length,
		});
		return { imported, updated, skipped };
	}
}
