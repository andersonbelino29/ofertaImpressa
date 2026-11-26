import { describe, expect, it } from "bun:test";
import { DomainError } from "@offer-hub/kernel";
import {
	contactInput,
	createTestCrm,
	ORG_A,
	STORE_A,
	STORE_INACTIVE,
	whatsappFor,
} from "../../testing/fixtures";
import { CONTACT_IMPORT_MESSAGES } from "./contact-import";

const file = (name = "contatos.xlsx", size = 10) => ({
	name,
	bytes: new Uint8Array(size),
});
const HEAD = ["NOME", "WHATSAPP", "TAGS"];

async function failure(promise: Promise<unknown>): Promise<DomainError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof DomainError) return error;
		throw error;
	}
	throw new Error("expected a DomainError");
}

describe("ContactImportService.import", () => {
	it("imports new numbers, updates the existing ones and reports skipped rows", async () => {
		const t = createTestCrm();
		const existing = await t.contacts.create(
			ORG_A,
			contactInput({ whatsapp: whatsappFor(1), consent: false, tags: ["vip"] }),
		);
		t.clock.advance();
		t.sheets.next(HEAD, [
			["Ana Paula", "(48) 99912-0001", "padaria; VIP"],
			["Bia Lopes", "48999120002", "açougue | bebidas"],
			["X", "48999120003", ""],
		]);
		const result = await t.imports.import(ORG_A, { storeId: STORE_A }, file());
		expect(result).toEqual({
			imported: 1,
			updated: 1,
			skipped: [{ row: 4, reason: CONTACT_IMPORT_MESSAGES.name }],
		});

		const updated = t.uow.state.contacts.get(existing.id);
		expect(updated).toMatchObject({
			name: "João Silva",
			tags: ["vip", "padaria"],
			consent: true,
			consentAt: t.clock.now(),
		});
		const created = [...t.uow.state.contacts.values()].find(
			(c) => c.whatsapp === whatsappFor(2),
		);
		expect(created).toMatchObject({
			name: "Bia Lopes",
			source: "import",
			consent: true,
			status: "active",
			tags: ["açougue", "bebidas"],
		});
		expect(t.events.events.at(-1)).toEqual({
			type: "contact.imported",
			organizationId: ORG_A,
			payload: { storeId: STORE_A, imported: 1, updated: 1, skipped: 1 },
		});
	});

	it("keeps the original consent time of a contact that already consented", async () => {
		const t = createTestCrm();
		const existing = await t.contacts.create(
			ORG_A,
			contactInput({ whatsapp: whatsappFor(1) }),
		);
		t.clock.advance();
		t.sheets.next(HEAD, [["Ana Paula", whatsappFor(1), ""]]);
		await t.imports.import(ORG_A, { storeId: STORE_A }, file("c.csv"));
		expect(t.uow.state.contacts.get(existing.id)?.consentAt).toEqual(
			existing.consentAt,
		);
	});

	it("rejects files by type, size, columns, row count and emptiness on the file field", async () => {
		const t = createTestCrm();
		const cases: [() => void, ReturnType<typeof file>, string][] = [
			[() => {}, file("contatos.pdf"), CONTACT_IMPORT_MESSAGES.file],
			[
				() => {},
				file("a.xlsx", 5 * 1024 * 1024 + 1),
				CONTACT_IMPORT_MESSAGES.tooLarge,
			],
			[
				() => t.sheets.next(["NOME", "TAGS"], [["Ana", "x"]]),
				file(),
				CONTACT_IMPORT_MESSAGES.columns,
			],
			[
				() =>
					t.sheets.next(
						HEAD,
						Array.from({ length: 5001 }, () => ["Ana", "1"]),
					),
				file(),
				CONTACT_IMPORT_MESSAGES.tooManyRows,
			],
			[
				() => t.sheets.next(HEAD, [["", "", ""]]),
				file(),
				CONTACT_IMPORT_MESSAGES.empty,
			],
		];
		for (const [arrange, input, message] of cases) {
			arrange();
			const error = await failure(
				t.imports.import(ORG_A, { storeId: STORE_A }, input),
			);
			expect(error.errors?.[0]).toMatchObject({ path: "file", message });
		}
		expect(t.uow.state.contacts.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});

	it("400 on storeId for an invalid or inactive store", async () => {
		const t = createTestCrm();
		t.sheets.next(HEAD, [["Ana Paula", whatsappFor(1), ""]]);
		for (const storeId of ["x", STORE_INACTIVE]) {
			const error = await failure(t.imports.import(ORG_A, { storeId }, file()));
			expect(error.errors?.[0]).toMatchObject({
				path: "storeId",
				message: "Selecione uma loja ativa.",
			});
		}
		expect(t.sheets.files).toEqual([]);
	});

	it("imports nothing when a write fails", async () => {
		const t = createTestCrm();
		t.sheets.next(HEAD, [
			["Ana Paula", whatsappFor(1), ""],
			["Bia Lopes", whatsappFor(2), ""],
		]);
		t.uow.failNext("contacts.findManyByWhatsapp");
		await expect(
			t.imports.import(ORG_A, { storeId: STORE_A }, file()),
		).rejects.toThrow("Injected failure");
		expect(t.uow.state.contacts.size).toBe(0);
		expect(t.events.events).toEqual([]);
	});
});
