import { describe, expect, it } from "vitest";
import { MESSAGE_STATUSES, nextContactStatus, visibleTags } from "./labels";

describe("contacts labels", () => {
	it("toggles the status", () => {
		expect(nextContactStatus("active")).toBe("inactive");
		expect(nextContactStatus("inactive")).toBe("active");
	});

	it("shows the first tags and counts the rest", () => {
		expect(visibleTags(["a", "b", "c"])).toEqual({
			shown: ["a", "b"],
			hidden: 1,
		});
		expect(visibleTags([])).toEqual({ shown: [], hidden: 0 });
	});

	it("lists every message status", () => {
		expect(MESSAGE_STATUSES).toContain("received");
	});
});
