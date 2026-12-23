import { describe, expect, it } from "bun:test";
import { createTestBilling } from "@offer-hub/billing/testing";
import { createTestDb } from "@offer-hub/db/testing";
import { opsModule, opsTags } from "./ops.module";

describe("opsModule", () => {
	it("mounts the ops tag and the /v1/ops login route", async () => {
		const db = await createTestDb();
		const billing = createTestBilling();
		try {
			const app = opsModule({
				db,
				billing,
				credentials: {
					email: "ops@test.com",
					password: "password-123",
					sessionSecret: "a".repeat(32),
				},
			});
			expect(opsTags.map((tag) => tag.name)).toEqual(["Ops"]);
			const res = await app.handle(
				new Request("http://localhost/v1/ops/login", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						email: "ops@test.com",
						password: "password-123",
					}),
				}),
			);
			expect(res.status).toBe(200);
		} finally {
			db.close();
		}
	});
});
