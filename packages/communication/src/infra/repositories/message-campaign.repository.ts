import type { Database } from "@offer-hub/db";
import { escapeLike, keyset } from "@offer-hub/db/pagination";
import { messageCampaigns } from "@offer-hub/db/schema/communication";
import { DomainError } from "@offer-hub/kernel";
import { and, asc, eq, ilike, inArray, lte, type SQL, sql } from "drizzle-orm";
import type { MessageCampaign } from "../../core/campaigns/message-campaign";
import type {
	CampaignFilter,
	CampaignSort,
	MessageCampaignRepository,
} from "../../core/ports";
import { toCampaign } from "../mappers";

const SORT_COLUMNS = {
	createdAt: messageCampaigns.createdAt,
	name: messageCampaigns.name,
} as const;

const SORT_VALUE: Record<
	CampaignSort["field"],
	(c: MessageCampaign) => string
> = {
	createdAt: (c) => c.createdAt.toISOString(),
	name: (c) => c.name,
};

const byId = (organizationId: string, id: string) =>
	and(
		eq(messageCampaigns.organizationId, organizationId),
		eq(messageCampaigns.id, id),
	);

function filterOf(
	organizationId: string,
	filter: CampaignFilter,
): SQL | undefined {
	const search = filter.search?.trim();
	return and(
		eq(messageCampaigns.organizationId, organizationId),
		search
			? ilike(messageCampaigns.name, `%${escapeLike(search)}%`)
			: undefined,
		filter.status?.length
			? inArray(messageCampaigns.status, filter.status)
			: undefined,
		filter.storeIds?.length
			? inArray(messageCampaigns.storeId, filter.storeIds)
			: undefined,
	);
}

export function createMessageCampaignRepository(
	db: Database,
): MessageCampaignRepository {
	return {
		async findById(organizationId, id) {
			const [row] = await db
				.select()
				.from(messageCampaigns)
				.where(byId(organizationId, id))
				.limit(1);
			return row ? toCampaign(row) : null;
		},

		async list(organizationId, filter, sort, page) {
			const k = keyset(
				sort,
				SORT_COLUMNS[sort.field],
				messageCampaigns.id,
				page,
				sort.field === "createdAt" ? (value) => new Date(value) : undefined,
			);
			const rows = await db
				.select()
				.from(messageCampaigns)
				.where(and(filterOf(organizationId, filter), k.where))
				.orderBy(...k.orderBy)
				.limit(k.take);
			return k.result(rows.map(toCampaign), SORT_VALUE[sort.field]);
		},

		async counts(organizationId) {
			const rows = await db
				.select({
					status: messageCampaigns.status,
					count: sql<number>`count(*)::int`,
					recipients: sql<number>`coalesce(sum(${messageCampaigns.recipientsCount}), 0)::int`,
				})
				.from(messageCampaigns)
				.where(eq(messageCampaigns.organizationId, organizationId))
				.groupBy(messageCampaigns.status);
			const counts = {
				draft: 0,
				scheduled: 0,
				sent: 0,
				canceled: 0,
				messagesSent: 0,
			};
			for (const row of rows) {
				counts[row.status] = row.count;
				if (row.status === "sent") counts.messagesSent = row.recipients;
			}
			return counts;
		},

		async insert(campaign) {
			const [row] = await db
				.insert(messageCampaigns)
				.values(campaign)
				.returning();
			return toCampaign(row as typeof messageCampaigns.$inferSelect);
		},

		async update(organizationId, id, patch) {
			const [row] = await db
				.update(messageCampaigns)
				.set(patch)
				.where(byId(organizationId, id))
				.returning();
			if (!row) throw DomainError.notFound("message_campaign", id);
			return toCampaign(row);
		},

		async updateIfStatus(organizationId, id, from, patch) {
			const [row] = await db
				.update(messageCampaigns)
				.set(patch)
				.where(
					and(
						byId(organizationId, id),
						inArray(messageCampaigns.status, [...from]),
					),
				)
				.returning();
			return row ? toCampaign(row) : null;
		},

		async delete(organizationId, id) {
			await db.delete(messageCampaigns).where(byId(organizationId, id));
		},

		// The scheduler's cross-tenant read: due campaigns of every organization.
		async listDue(now, limit) {
			const rows = await db
				.select()
				.from(messageCampaigns)
				.where(
					and(
						eq(messageCampaigns.status, "scheduled"),
						lte(messageCampaigns.scheduledAt, now),
					),
				)
				.orderBy(asc(messageCampaigns.scheduledAt), asc(messageCampaigns.id))
				.limit(limit);
			return rows.map(toCampaign);
		},
	};
}
