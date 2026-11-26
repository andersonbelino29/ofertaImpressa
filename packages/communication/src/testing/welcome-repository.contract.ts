import { beforeAll, describe, expect, it } from "bun:test";
import { randomUUIDv7 } from "bun";
import type { CommunicationRepositories } from "../core/ports";

export function welcomeRepositoryContract(
	name: string,
	setup: () => Promise<CommunicationRepositories>,
) {
	describe(`WelcomeMessageRepository contract (${name})`, () => {
		let repos: CommunicationRepositories;
		beforeAll(async () => {
			repos = await setup();
		});

		it("saves, replaces and finds per organization and store", async () => {
			const org = randomUUIDv7();
			const storeId = randomUUIDv7();
			expect(await repos.welcome.find(org, storeId)).toBeNull();
			const first = {
				organizationId: org,
				storeId,
				body: "Olá [NOME]",
				updatedAt: new Date("2026-11-01T12:00:00.000Z"),
			};
			expect(await repos.welcome.save(first)).toEqual(first);
			const second = {
				...first,
				body: "Oi [NOME] do [LOJA]",
				updatedAt: new Date("2026-11-02T12:00:00.000Z"),
			};
			await repos.welcome.save(second);
			expect(await repos.welcome.find(org, storeId)).toEqual(second);
			expect(await repos.welcome.find(randomUUIDv7(), storeId)).toBeNull();
			expect(await repos.welcome.find(org, randomUUIDv7())).toBeNull();
		});
	});
}
