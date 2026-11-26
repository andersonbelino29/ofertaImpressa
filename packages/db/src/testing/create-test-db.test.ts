import { afterAll, describe, expect, it } from "bun:test";
import { pingDb } from "../health/ping-db";
import { users } from "../schema";
import { createTestDb } from "./create-test-db";

const db = await createTestDb();
afterAll(() => db.close());

describe("createTestDb", () => {
	it("applies the schema to an in-memory Postgres", async () => {
		await db.insert(users).values({ name: "Ada", email: "ada@example.com" });
		const rows = await db.select().from(users);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.email).toBe("ada@example.com");
		// `$defaultFn(() => randomUUIDv7())` fills the primary key.
		expect(rows[0]?.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(rows[0]?.id[14]).toBe("7");
	});

	it("answers the readiness probe", async () => {
		await expect(pingDb(db)).resolves.toBeUndefined();
	});
});
