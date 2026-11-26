import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "../testing/create-test-auth";
import { createMeRepository } from "./me.repository";

const t = await createTestAuth();
afterAll(() => t.close());
const repo = createMeRepository(t.db);

describe("MeRepository.findUser", () => {
	it("returns the public profile of a user", async () => {
		const { userId } = await t.signUp("ana@acme.com", "Ana");
		expect(await repo.findUser(userId)).toEqual({
			id: userId,
			name: "Ana",
			email: "ana@acme.com",
			image: null,
		});
	});

	it("returns null for an unknown id", async () => {
		expect(
			await repo.findUser("01900000-0000-7000-8000-000000000000"),
		).toBeNull();
	});
});
