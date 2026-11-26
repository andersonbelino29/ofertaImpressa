import { describe, expect, it } from "vitest";
import {
	type ApiKey,
	createApiKeySchema,
	keyProfile,
	maskedKey,
	sortKeys,
} from "./api-keys";

const key = (id: string, createdAt: string): ApiKey => ({
	id,
	name: id,
	start: "org_ab",
	enabled: true,
	createdAt,
	expiresAt: null,
	lastRequest: null,
	metadata: null,
});

describe("api keys model", () => {
	it("reads the profile from the metadata (read-only by default)", () => {
		expect(keyProfile({ metadata: { profile: "standard" } })).toBe("standard");
		expect(keyProfile({ metadata: { profile: "other" } })).toBe("readonly");
		expect(keyProfile({ metadata: null })).toBe("readonly");
	});

	it("masks the key with its first characters", () => {
		expect(maskedKey({ start: "org_ab" })).toBe("org_ab••••••••");
		expect(maskedKey({ start: null, prefix: "org_" })).toBe("org_••••••••");
		expect(maskedKey({ start: null })).toBe("••••••••");
	});

	it("sorts newest first", () => {
		expect(
			sortKeys([key("a", "2026-01-01"), key("b", "2026-03-01")]).map(
				(k) => k.id,
			),
		).toEqual(["b", "a"]);
	});

	it("validates the name (1–32)", () => {
		const schema = createApiKeySchema((k) => k);
		expect(schema.parse({ name: " ERP ", profile: "readonly" }).name).toBe(
			"ERP",
		);
		expect(
			schema.safeParse({ name: " ", profile: "readonly" }).error?.issues[0]
				?.message,
		).toBe("nameRequired");
		expect(
			schema.safeParse({ name: "x".repeat(33), profile: "standard" }).error
				?.issues[0]?.message,
		).toBe("nameMax");
	});
});
