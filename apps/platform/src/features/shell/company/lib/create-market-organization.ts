import { authClient } from "@/lib/auth-client";
import { slugFromName } from "./slug-from-name";

const SLUG_TAKEN = new Set([
	"ORGANIZATION_ALREADY_EXISTS",
	"ORGANIZATION_SLUG_ALREADY_TAKEN",
]);
const MAX_ATTEMPTS = 6;

/** `mercado-central`, `mercado-central-2`, … then a random suffix. */
export function slugCandidate(base: string, attempt: number) {
	const root = base || "mercado";
	if (attempt === 0) return root;
	const suffix =
		attempt < MAX_ATTEMPTS - 1
			? String(attempt + 1)
			: Math.random().toString(36).slice(2, 7);
	return `${root.slice(0, 48 - suffix.length - 1)}-${suffix}`;
}

export type CreatedOrganization = { id: string; name: string; slug: string };

export class OrganizationCreateError extends Error {
	override readonly name = "OrganizationCreateError";
}

/**
 * Creates the market's organization (the account), named after "Nome do
 * mercado", with a slug derived from the name (suffix on collision), and makes
 * it the active one. `metadata` keeps what the sign-up collected (WhatsApp).
 */
export async function createMarketOrganization(input: {
	name: string;
	metadata?: Record<string, string>;
}): Promise<CreatedOrganization> {
	const name = input.name.trim();
	const base = slugFromName(name);
	for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
		const created = await authClient.organization.create({
			name,
			slug: slugCandidate(base, attempt),
			...(input.metadata ? { metadata: input.metadata } : {}),
		});
		if (created.data) {
			const active = await authClient.organization.setActive({
				organizationId: created.data.id,
			});
			if (active.error) {
				throw new OrganizationCreateError(active.error.message ?? "");
			}
			return {
				id: created.data.id,
				name: created.data.name,
				slug: created.data.slug,
			};
		}
		if (!SLUG_TAKEN.has(created.error?.code ?? "")) {
			throw new OrganizationCreateError(created.error?.message ?? "");
		}
	}
	throw new OrganizationCreateError("slug");
}
