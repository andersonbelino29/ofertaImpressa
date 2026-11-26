import { afterAll, describe, expect, it } from "bun:test";
import { createTestAuth } from "../testing/create-test-auth";
import { createMembersRepository } from "./members.repository";

const t = await createTestAuth();
afterAll(() => t.close());
const repo = createMembersRepository(t.db);

const owner = await t.signUp("owner@acme.com", "Owner");
const org = await t.createActiveOrganization(owner.headers, "acme");
for (const name of ["Bia", "Caio"]) {
	// distinct createdAt: within the same millisecond the order falls back to the id
	await Bun.sleep(2);
	const user = await t.signUp(`${name.toLowerCase()}@acme.com`, name);
	await t.addMember(org.id, user.userId, "member");
}
const other = await t.signUp("other@other.com");
await t.createActiveOrganization(other.headers, "other");

describe("MembersRepository.listByOrganization", () => {
	it("lists the organization's members oldest first", async () => {
		const rows = await repo.listByOrganization(org.id, { take: 10 });
		expect(rows.map((r) => r.user.email)).toEqual([
			"owner@acme.com",
			"bia@acme.com",
			"caio@acme.com",
		]);
	});

	it("continues after a (createdAt, id) cursor", async () => {
		const [first] = await repo.listByOrganization(org.id, { take: 1 });
		if (!first) throw new Error("expected a member");
		const rest = await repo.listByOrganization(org.id, {
			take: 10,
			after: [first.createdAt.toISOString(), first.id],
		});
		expect(rest.map((r) => r.user.email)).toEqual([
			"bia@acme.com",
			"caio@acme.com",
		]);
	});

	it("filters by name or e-mail with search", async () => {
		const rows = await repo.listByOrganization(org.id, {
			take: 10,
			search: "bi",
		});
		expect(rows.map((r) => r.user.name)).toEqual(["Bia"]);
	});
});
