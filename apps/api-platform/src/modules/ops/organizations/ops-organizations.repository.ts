import type { Database } from "@offer-hub/db";
import { members, organizations, users } from "@offer-hub/db/schema/auth";
import { subscriptions } from "@offer-hub/db/schema/billing";
import { and, asc, eq } from "drizzle-orm";

export type OpsOrganizationRow = {
	id: string;
	name: string;
	slug: string;
	createdAt: Date;
	ownerEmail: string | null;
	ownerName: string | null;
	plan: "trial" | "monthly" | "annual" | null;
	status: "trialing" | "active" | "suspended" | "canceled" | null;
	trialEndsAt: Date | null;
	subscriptionUpdatedAt: Date | null;
};

/**
 * Cross-tenant directory for the ops console. Lives in the API composition
 * root (not an area package) because it joins auth + billing tables.
 */
export function createOpsOrganizationsRepository(db: Database) {
	return {
		async list(): Promise<OpsOrganizationRow[]> {
			const [orgs, subs, owners] = await Promise.all([
				db
					.select({
						id: organizations.id,
						name: organizations.name,
						slug: organizations.slug,
						createdAt: organizations.createdAt,
					})
					.from(organizations)
					.orderBy(asc(organizations.createdAt)),
				db.select().from(subscriptions),
				db
					.select({
						organizationId: members.organizationId,
						email: users.email,
						name: users.name,
						createdAt: members.createdAt,
					})
					.from(members)
					.innerJoin(users, eq(users.id, members.userId))
					.where(eq(members.role, "owner"))
					.orderBy(asc(members.createdAt)),
			]);

			const subByOrg = new Map(
				subs.map((row) => [row.organizationId, row] as const),
			);
			const ownerByOrg = new Map<string, { email: string; name: string }>();
			for (const owner of owners) {
				if (ownerByOrg.has(owner.organizationId)) continue;
				ownerByOrg.set(owner.organizationId, {
					email: owner.email,
					name: owner.name,
				});
			}

			return orgs.map((org) => {
				const sub = subByOrg.get(org.id);
				const owner = ownerByOrg.get(org.id);
				return {
					id: org.id,
					name: org.name,
					slug: org.slug,
					createdAt: org.createdAt,
					ownerEmail: owner?.email ?? null,
					ownerName: owner?.name ?? null,
					plan: sub?.plan ?? null,
					status: sub?.status ?? null,
					trialEndsAt: sub?.trialEndsAt ?? null,
					subscriptionUpdatedAt: sub?.updatedAt ?? null,
				};
			});
		},

		async hasOrganization(id: string): Promise<boolean> {
			const [row] = await db
				.select({ id: organizations.id })
				.from(organizations)
				.where(eq(organizations.id, id))
				.limit(1);
			return Boolean(row);
		},

		async ownerEmail(organizationId: string): Promise<string | null> {
			const [row] = await db
				.select({ email: users.email })
				.from(members)
				.innerJoin(users, eq(users.id, members.userId))
				.where(
					and(
						eq(members.organizationId, organizationId),
						eq(members.role, "owner"),
					),
				)
				.orderBy(asc(members.createdAt))
				.limit(1);
			return row?.email ?? null;
		},
	};
}

export type OpsOrganizationsRepository = ReturnType<
	typeof createOpsOrganizationsRepository
>;
