import { describe, expect, it } from "bun:test";
import {
	CONTACT_TAG_MAX,
	CONTACT_TAGS_MAX,
	isNewContact,
	mergeTags,
	newContactsSince,
	normalizeTags,
	splitTags,
} from "./contact";

const now = new Date("2026-11-10T12:00:00.000Z");

describe("new contacts window", () => {
	it("starts 72 h before now", () => {
		expect(newContactsSince(now).toISOString()).toBe(
			"2026-11-07T12:00:00.000Z",
		);
	});

	it("is new up to exactly 72 h, not after", () => {
		expect(
			isNewContact({ createdAt: new Date("2026-11-07T12:00:00.000Z") }, now),
		).toBe(true);
		expect(
			isNewContact({ createdAt: new Date("2026-11-07T11:59:59.999Z") }, now),
		).toBe(false);
	});
});

describe("tags", () => {
	it("splits on , ; | and drops blanks and duplicates ignoring case", () => {
		expect(
			splitTags("Cliente frequente; Açougue | vip,,  VIP ; açougue"),
		).toEqual(["Cliente frequente", "Açougue", "vip"]);
		expect(splitTags("")).toEqual([]);
	});

	it("collapses inner spaces", () => {
		expect(normalizeTags(["  dia   da carne "])).toEqual(["dia da carne"]);
	});

	it("merges keeping the existing first, within the limits", () => {
		expect(mergeTags(["VIP"], ["vip", "Padaria"])).toEqual(["VIP", "Padaria"]);
		const many = Array.from({ length: 30 }, (_, i) => `t${i}`);
		expect(mergeTags([], many)).toHaveLength(CONTACT_TAGS_MAX);
		expect(mergeTags([], ["x".repeat(CONTACT_TAG_MAX + 1), "ok"])).toEqual([
			"ok",
		]);
	});
});
