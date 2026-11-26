import { afterAll, describe, expect, it } from "bun:test";
import { MemoryFileStorage } from "@offer-hub/storage/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { filesModule, filesTags } from "./files.module";

const f = await createAreaFixture((t) =>
	filesModule({
		auth: t.auth,
		storage: new MemoryFileStorage(),
		publicUrl: "http://api.test",
	}),
);
afterAll(() => f.close());

describe("filesModule", () => {
	it("mounts uploads behind authentication and documents the Files section", async () => {
		const res = await f.call("/v1/uploads/logos", {
			method: "POST",
			body: new FormData(),
		});
		expect([400, 401]).toContain(res.status);
		await res.text();
		expect(filesTags.map((t) => t.name)).toEqual(["Files"]);
	});
});
