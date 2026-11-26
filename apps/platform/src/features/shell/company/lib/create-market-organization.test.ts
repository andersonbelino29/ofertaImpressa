import { beforeEach, describe, expect, it, vi } from "vitest";

const organization = vi.hoisted(() => ({
	create: vi.fn(),
	setActive: vi.fn(),
}));
vi.mock("@/lib/auth-client", () => ({ authClient: { organization } }));

import {
	createMarketOrganization,
	OrganizationCreateError,
	slugCandidate,
} from "./create-market-organization";

const taken = {
	data: null,
	error: { code: "ORGANIZATION_SLUG_ALREADY_TAKEN" },
};

beforeEach(() => {
	organization.setActive.mockResolvedValue({ data: {}, error: null });
});

describe("slugCandidate", () => {
	it("adds a numeric suffix, then a random one, within 48 characters", () => {
		expect(slugCandidate("mercado-central", 0)).toBe("mercado-central");
		expect(slugCandidate("mercado-central", 1)).toBe("mercado-central-2");
		expect(slugCandidate("", 0)).toBe("mercado");
		const last = slugCandidate("x".repeat(48), 5);
		expect(last.length).toBeLessThanOrEqual(48);
		expect(last).toMatch(/^x+-[a-z0-9]+$/);
	});
});

describe("createMarketOrganization", () => {
	it("creates with the slug of the name and makes it active", async () => {
		organization.create.mockResolvedValueOnce({
			data: { id: "org-1", name: "Mercado Central", slug: "mercado-central" },
			error: null,
		});
		const created = await createMarketOrganization({
			name: " Mercado Central ",
			metadata: { whatsapp: "48999999999" },
		});
		expect(created.id).toBe("org-1");
		expect(organization.create).toHaveBeenCalledWith({
			name: "Mercado Central",
			slug: "mercado-central",
			metadata: { whatsapp: "48999999999" },
		});
		expect(organization.setActive).toHaveBeenCalledWith({
			organizationId: "org-1",
		});
	});

	it("retries with a suffix when the slug is taken", async () => {
		organization.create.mockResolvedValueOnce(taken).mockResolvedValueOnce({
			data: { id: "org-2", name: "Mercado", slug: "mercado-2" },
			error: null,
		});
		await createMarketOrganization({ name: "Mercado" });
		expect(organization.create).toHaveBeenLastCalledWith({
			name: "Mercado",
			slug: "mercado-2",
		});
	});

	it("fails on any other error, on setActive errors and after the last attempt", async () => {
		organization.create.mockResolvedValueOnce({
			data: null,
			error: { code: "UNAUTHORIZED", message: "no" },
		});
		await expect(createMarketOrganization({ name: "Mercado" })).rejects.toThrow(
			OrganizationCreateError,
		);

		organization.create.mockResolvedValueOnce({
			data: { id: "org-3", name: "M", slug: "m" },
			error: null,
		});
		organization.setActive.mockResolvedValueOnce({
			data: null,
			error: { message: "x" },
		});
		await expect(createMarketOrganization({ name: "M" })).rejects.toThrow("x");

		organization.create.mockResolvedValue(taken);
		await expect(createMarketOrganization({ name: "M" })).rejects.toThrow(
			"slug",
		);
	});
});
