import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { CommunicationRepositories } from "../core/ports";
import type { WhatsappConnection } from "../core/whatsapp/whatsapp-connection";
import type { NewWhatsappTemplate } from "../core/whatsapp/whatsapp-template";

const at = (n: number) =>
	new Date(Date.parse("2026-11-01T12:00:00.000Z") + n * 1000);

type Setup = () => Promise<CommunicationRepositories>;

export function whatsappConnectionRepositoryContract(
	name: string,
	setup: Setup,
) {
	describe(`WhatsappConnectionRepository contract (${name})`, () => {
		let repos: CommunicationRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const connection = (
			organizationId: string,
			overrides: Partial<WhatsappConnection> = {},
		): WhatsappConnection => ({
			organizationId,
			mode: "normal",
			status: "pending",
			connectionId: null,
			phoneNumber: null,
			webhookTokenHash: randomUUIDv7(),
			connectedAt: null,
			createdAt: at(1),
			updatedAt: at(1),
			...overrides,
		});

		it("saves, finds by organization and by token hash", async () => {
			const org = randomUUIDv7();
			expect(await repos.whatsappConnections.find(org)).toBeNull();
			const input = connection(org);
			expect(await repos.whatsappConnections.save(input)).toEqual(input);
			expect(await repos.whatsappConnections.find(org)).toEqual(input);
			expect(
				await repos.whatsappConnections.findByTokenHash(input.webhookTokenHash),
			).toEqual(input);
			expect(
				await repos.whatsappConnections.findByTokenHash("nope"),
			).toBeNull();
		});

		it("replaces the organization's connection, keeping its creation time", async () => {
			const org = randomUUIDv7();
			const first = connection(org);
			await repos.whatsappConnections.save(first);
			const next = connection(org, {
				mode: "coexistence",
				status: "connected",
				connectionId: "conn-1",
				phoneNumber: "+5511999999999",
				connectedAt: at(5),
				createdAt: at(9),
				updatedAt: at(5),
			});
			await repos.whatsappConnections.save(next);
			expect(await repos.whatsappConnections.find(org)).toEqual({
				...next,
				createdAt: first.createdAt,
			});
			expect(
				await repos.whatsappConnections.findByTokenHash(first.webhookTokenHash),
			).toBeNull();
		});
	});
}

export function whatsappTemplateRepositoryContract(name: string, setup: Setup) {
	describe(`WhatsappTemplateRepository contract (${name})`, () => {
		let repos: CommunicationRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const template = (
			organizationId: string,
			templateName: string,
			n: number,
			overrides: Partial<NewWhatsappTemplate> = {},
		): NewWhatsappTemplate => ({
			organizationId,
			name: templateName,
			language: "pt_BR",
			category: "marketing",
			status: "pending",
			body: "Olá [NOME], ofertas no [LOJA]!",
			variables: ["name", "store"],
			createdAt: at(n),
			updatedAt: at(n),
			...overrides,
		});

		it("inserts, finds by id and by name+language, within the organization", async () => {
			const org = randomUUIDv7();
			const saved = await repos.whatsappTemplates.insert(
				template(org, "oferta", 1),
			);
			expect(saved).toEqual({ ...template(org, "oferta", 1), id: saved.id });
			expect(await repos.whatsappTemplates.findById(org, saved.id)).toEqual(
				saved,
			);
			expect(
				await repos.whatsappTemplates.findById(randomUUIDv7(), saved.id),
			).toBeNull();
			expect(
				await repos.whatsappTemplates.findByName(org, "oferta", "pt_BR"),
			).toEqual(saved);
			expect(
				await repos.whatsappTemplates.findByName(org, "oferta", "en_US"),
			).toBeNull();
		});

		it("lists newest first and only the organization's", async () => {
			const org = randomUUIDv7();
			await repos.whatsappTemplates.insert(template(org, "a", 1));
			await repos.whatsappTemplates.insert(template(org, "b", 3));
			await repos.whatsappTemplates.insert(template(org, "c", 2));
			await repos.whatsappTemplates.insert(template(randomUUIDv7(), "d", 4));
			expect(
				(await repos.whatsappTemplates.list(org)).map((t) => t.name),
			).toEqual(["b", "c", "a"]);
		});

		it("refuses a duplicated name and language in one organization", async () => {
			const org = randomUUIDv7();
			await repos.whatsappTemplates.insert(template(org, "oferta", 1));
			await expect(
				repos.whatsappTemplates.insert(template(org, "oferta", 2)),
			).rejects.toThrow();
			await repos.whatsappTemplates.insert(
				template(org, "oferta", 3, { language: "en_US" }),
			);
		});

		it("updates the status and 404s for an unknown id", async () => {
			const org = randomUUIDv7();
			const saved = await repos.whatsappTemplates.insert(
				template(org, "oferta", 1),
			);
			const updated = await repos.whatsappTemplates.update(org, saved.id, {
				status: "approved",
				updatedAt: at(9),
			});
			expect(updated).toMatchObject({ status: "approved", updatedAt: at(9) });
			await expect(
				repos.whatsappTemplates.update(randomUUIDv7(), saved.id, {
					status: "rejected",
				}),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("deletes only within the organization", async () => {
			const org = randomUUIDv7();
			const saved = await repos.whatsappTemplates.insert(
				template(org, "oferta", 1),
			);
			await repos.whatsappTemplates.delete(randomUUIDv7(), saved.id);
			expect(
				await repos.whatsappTemplates.findById(org, saved.id),
			).not.toBeNull();
			await repos.whatsappTemplates.delete(org, saved.id);
			expect(await repos.whatsappTemplates.findById(org, saved.id)).toBeNull();
		});
	});
}

export function whatsappRepositoryContract(name: string, setup: Setup) {
	whatsappConnectionRepositoryContract(name, setup);
	whatsappTemplateRepositoryContract(name, setup);
}
