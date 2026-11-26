import type { SecondaryStorage } from "../storage/secondary-storage";

export type Membership = { memberId: string; role: string };

type MemberRow = { id: string; role: string };
type MemberFinder = (
	organizationId: string,
	userId: string,
) => Promise<MemberRow | null>;

const CACHE_TTL_SECONDS = 60;

export const membershipCacheKey = (organizationId: string, userId: string) =>
	`membership:${organizationId}:${userId}`;

/**
 * Member lookup with a short read-through cache in secondary storage, so
 * repeated authenticated requests don't hit the `member` table. The cache is
 * invalidated by organization hooks on add/remove/role change (see auth.ts);
 * the TTL bounds staleness for paths without hooks (e.g. leaving an org).
 */
export function createMembershipLookup(
	find: MemberFinder,
	storage?: SecondaryStorage,
) {
	return async function getMembership(
		organizationId: string,
		userId: string,
	): Promise<Membership | null> {
		const key = membershipCacheKey(organizationId, userId);
		const cached = await storage?.get(key);
		if (cached) return JSON.parse(cached) as Membership;

		const row = await find(organizationId, userId);
		if (!row) return null; // never cache negatives: an invite may land any second

		const membership = { memberId: row.id, role: row.role };
		await storage?.set(key, JSON.stringify(membership), CACHE_TTL_SECONDS);
		return membership;
	};
}

export async function invalidateMembership(
	storage: SecondaryStorage | undefined,
	organizationId: string,
	userId: string,
) {
	await storage?.delete(membershipCacheKey(organizationId, userId));
}
