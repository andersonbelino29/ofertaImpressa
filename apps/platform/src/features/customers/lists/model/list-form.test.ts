import { CONTACT_LIST_MESSAGES } from "@offer-hub/crm";
import { describe, expect, it } from "vitest";
import { listFixture } from "../../contacts/testing";
import {
	emptyListForm,
	listFormSchema,
	listFormValues,
	selectAll,
	toggleId,
	toListInput,
	toListPatch,
} from "./list-form";

describe("list form", () => {
	it("requires a name up to 120 characters", () => {
		const empty = listFormSchema.safeParse(emptyListForm());
		expect(empty.error?.issues[0]?.message).toBe(CONTACT_LIST_MESSAGES.name);
		const long = listFormSchema.safeParse({
			name: "x".repeat(121),
			description: "",
		});
		expect(long.error?.issues[0]?.message).toBe(CONTACT_LIST_MESSAGES.nameMax);
	});

	it("maps values both ways", () => {
		expect(listFormValues(listFixture({ description: null }))).toEqual({
			name: "Clientes do açougue",
			description: "",
		});
		expect(toListPatch({ name: " VIP ", description: " " })).toEqual({
			name: "VIP",
			description: null,
		});
		expect(toListInput({ name: "VIP", description: "Top" }, ["a"])).toEqual({
			name: "VIP",
			description: "Top",
			contactIds: ["a"],
		});
	});

	it("selects every result and toggles one", () => {
		expect(selectAll(["a"], ["a", "b"])).toEqual(["a", "b"]);
		expect(toggleId(["a"], "a")).toEqual([]);
		expect(toggleId([], "a")).toEqual(["a"]);
	});
});
