import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type {
	MessageCampaign,
	MessageCampaignStatus,
} from "../core/campaigns/message-campaign";
import {
	CAMPAIGN_SORT_FIELDS,
	type CampaignSort,
	type CommunicationRepositories,
} from "../core/ports";

const BASE = Date.parse("2026-11-01T12:00:00.000Z");
const at = (n: number) => new Date(BASE + n * 1000);

export function campaignRepositoryContract(
	name: string,
	setup: () => Promise<CommunicationRepositories>,
) {
	describe(`MessageCampaignRepository contract (${name})`, () => {
		let repos: CommunicationRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		const insert = (
			organizationId: string,
			campaignName: string,
			n: number,
			overrides: Partial<MessageCampaign> = {},
		) =>
			repos.campaigns.insert({
				organizationId,
				name: campaignName,
				storeId: null,
				listId: null,
				body: `Mensagem ${campaignName}`,
				templateId: null,
				status: "draft",
				aiGenerated: false,
				scheduledAt: null,
				sentAt: null,
				recipientsCount: 0,
				createdAt: at(n),
				updatedAt: at(n),
				...overrides,
			});

		async function seed() {
			const org = randomUUIDv7();
			const other = randomUUIDv7();
			const storeId = randomUUIDv7();
			const statuses: MessageCampaignStatus[] = [
				"draft",
				"scheduled",
				"sent",
				"canceled",
				"sent",
			];
			const names = ["Delta", "Alfa", "Charlie", "Bravo", "Eco"];
			const rows: MessageCampaign[] = [];
			for (const [i, status] of statuses.entries()) {
				rows.push(
					await insert(org, names[i] ?? "x", i + 1, {
						status,
						storeId: i < 2 ? storeId : null,
						recipientsCount: status === "sent" ? i * 10 : 0,
					}),
				);
			}
			await insert(other, "Alfa outra", 1, {
				status: "sent",
				recipientsCount: 99,
			});
			return { org, other, storeId, rows };
		}

		it("inserts and finds by id only within the organization", async () => {
			const org = randomUUIDv7();
			const campaign = await insert(org, "Quinta", 1, {
				listId: randomUUIDv7(),
				aiGenerated: true,
			});
			expect(campaign.id).toBeString();
			expect(await repos.campaigns.findById(org, campaign.id)).toEqual(
				campaign,
			);
			expect(
				await repos.campaigns.findById(randomUUIDv7(), campaign.id),
			).toBeNull();
		});

		it("filters by status, store and name", async () => {
			const { org, storeId } = await seed();
			const names = async (
				filter: Parameters<typeof repos.campaigns.list>[1],
			) =>
				(
					await repos.campaigns.list(
						org,
						filter,
						{ field: "name", direction: "asc" },
						{ limit: 10 },
					)
				).items.map((c) => c.name);
			expect(await names({})).toEqual([
				"Alfa",
				"Bravo",
				"Charlie",
				"Delta",
				"Eco",
			]);
			expect(await names({ status: ["sent"] })).toEqual(["Charlie", "Eco"]);
			expect(await names({ storeIds: [storeId] })).toEqual(["Alfa", "Delta"]);
			expect(await names({ search: "ALF" })).toEqual(["Alfa"]);
			expect(await names({ search: "%" })).toEqual([]);
		});

		for (const field of CAMPAIGN_SORT_FIELDS) {
			for (const direction of ["asc", "desc"] as const) {
				it(`sorts by ${field}:${direction} and paginates without repeats`, async () => {
					const { org } = await seed();
					const sort: CampaignSort = { field, direction };
					const first = await repos.campaigns.list(org, {}, sort, { limit: 3 });
					expect(first.nextCursor).not.toBeNull();
					const second = await repos.campaigns.list(org, {}, sort, {
						limit: 3,
						cursor: first.nextCursor ?? undefined,
					});
					expect(second.nextCursor).toBeNull();
					const all = [...first.items, ...second.items];
					expect(new Set(all.map((c) => c.id)).size).toBe(5);
					const value = (c: MessageCampaign) =>
						field === "name" ? c.name : c.createdAt.toISOString();
					const sorted = [...all].sort((a, b) =>
						value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0,
					);
					if (direction === "desc") sorted.reverse();
					expect(all.map((c) => c.id)).toEqual(sorted.map((c) => c.id));
				});
			}
		}

		it("counts per status and the recipients of sent campaigns", async () => {
			const { org } = await seed();
			expect(await repos.campaigns.counts(org)).toEqual({
				draft: 1,
				scheduled: 1,
				sent: 2,
				canceled: 1,
				messagesSent: 20 + 40,
			});
			expect(await repos.campaigns.counts(randomUUIDv7())).toEqual({
				draft: 0,
				scheduled: 0,
				sent: 0,
				canceled: 0,
				messagesSent: 0,
			});
		});

		it("updates, and refuses another organization's id", async () => {
			const org = randomUUIDv7();
			const campaign = await insert(org, "Antes", 1);
			const updated = await repos.campaigns.update(org, campaign.id, {
				name: "Depois",
				storeId: randomUUIDv7(),
				updatedAt: at(5),
			});
			expect(updated).toMatchObject({ name: "Depois", updatedAt: at(5) });
			await expect(
				repos.campaigns.update(randomUUIDv7(), campaign.id, { name: "x" }),
			).rejects.toMatchObject({ code: "not_found" });
		});

		it("updateIfStatus applies only while the status matches", async () => {
			const org = randomUUIDv7();
			const campaign = await insert(org, "Agendada", 1, {
				status: "scheduled",
				scheduledAt: at(10),
			});
			const sent = await repos.campaigns.updateIfStatus(
				org,
				campaign.id,
				["scheduled"],
				{
					status: "sent",
					sentAt: at(11),
					recipientsCount: 3,
				},
			);
			expect(sent).toMatchObject({
				status: "sent",
				sentAt: at(11),
				recipientsCount: 3,
			});
			expect(
				await repos.campaigns.updateIfStatus(org, campaign.id, ["scheduled"], {
					status: "sent",
				}),
			).toBeNull();
			expect(
				await repos.campaigns.updateIfStatus(
					randomUUIDv7(),
					campaign.id,
					["sent"],
					{
						name: "x",
					},
				),
			).toBeNull();
		});

		it("deletes only within the organization", async () => {
			const org = randomUUIDv7();
			const campaign = await insert(org, "Apagar", 1);
			await repos.campaigns.delete(randomUUIDv7(), campaign.id);
			expect(await repos.campaigns.findById(org, campaign.id)).not.toBeNull();
			await repos.campaigns.delete(org, campaign.id);
			expect(await repos.campaigns.findById(org, campaign.id)).toBeNull();
		});

		it("lists due scheduled campaigns of every organization, oldest first", async () => {
			const now = new Date("2030-01-01T00:00:00.000Z");
			const before = (ms: number) => new Date(now.getTime() - ms);
			const orgA = randomUUIDv7();
			const orgB = randomUUIDv7();
			const late = await insert(orgA, "Late", 1, {
				status: "scheduled",
				scheduledAt: before(1000),
			});
			const early = await insert(orgB, "Early", 2, {
				status: "scheduled",
				scheduledAt: before(60_000),
			});
			const exact = await insert(orgA, "Exact", 3, {
				status: "scheduled",
				scheduledAt: now,
			});
			await insert(orgA, "Future", 4, {
				status: "scheduled",
				scheduledAt: new Date(now.getTime() + 1000),
			});
			await insert(orgA, "Canceled", 5, {
				status: "canceled",
				scheduledAt: before(5000),
			});
			const due = await repos.campaigns.listDue(now, 100);
			const ids = due.map((c) => c.id);
			expect(ids.indexOf(early.id)).toBeLessThan(ids.indexOf(late.id));
			expect(ids.indexOf(late.id)).toBeLessThan(ids.indexOf(exact.id));
			expect(due.every((c) => c.status === "scheduled")).toBe(true);
			expect(
				due.every((c) => (c.scheduledAt?.getTime() ?? 0) <= now.getTime()),
			).toBe(true);
			expect(await repos.campaigns.listDue(now, 1)).toHaveLength(1);
		});
	});
}
