import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import type { Problem } from "@offer-hub/http";
import { MemoryFileStorage, TINY_PNG } from "@offer-hub/storage/testing";
import { createAreaFixture } from "../../testing/area-fixture";
import { filesModule, filesTags } from "./files.module";

const storage = new MemoryFileStorage();
const f = await createAreaFixture((t) =>
	filesModule({ auth: t.auth, storage, publicUrl: "http://api.test/" }),
);
afterAll(() => f.close());
let member: Record<string, string>;

beforeAll(async () => {
	member = (await f.joinAs("member@acme.com", "member")).bearer;
});

const upload = (
	headers: Record<string, string>,
	bytes: Uint8Array,
	name = "logo.png",
) => {
	const form = new FormData();
	form.set("file", new File([bytes], name, { type: "image/png" }));
	return f.call("/v1/uploads/logos", { method: "POST", headers, body: form });
};

describe("files module", () => {
	it("uploads a logo and serves it publicly with cache headers", async () => {
		const res = await upload(f.owner.bearer, TINY_PNG);
		expect(res.status).toBe(200);
		const { url, key } = (
			(await res.json()) as { data: { url: string; key: string } }
		).data;
		expect(key).toMatch(
			new RegExp(`^logos/${f.owner.organizationId}/[0-9a-f-]+\\.png$`),
		);
		expect(url).toBe(`http://api.test/v1/files/${key}`);
		const file = await f.call(`/v1/files/${key}`);
		expect(file.status).toBe(200);
		expect(file.headers.get("content-type")).toBe("image/png");
		expect(file.headers.get("cache-control")).toContain("immutable");
		expect(file.headers.get("x-content-type-options")).toBe("nosniff");
		expect(new Uint8Array(await file.arrayBuffer()).length).toBe(
			TINY_PNG.length,
		);
		expect(filesTags.map((t) => t.name)).toEqual(["Files"]);
	});

	it("refuses something that is not an image (400) and members (403)", async () => {
		const bad = await upload(
			f.owner.bearer,
			new TextEncoder().encode("hello"),
			"a.txt",
		);
		expect(bad.status).toBe(400);
		expect(((await bad.json()) as Problem).errors?.[0]).toMatchObject({
			path: "file",
		});
		const forbidden = await upload(member, TINY_PNG);
		expect(forbidden.status).toBe(403);
		await forbidden.json();
		const anonymous = await upload({}, TINY_PNG);
		expect(anonymous.status).toBe(401);
		await anonymous.json();
	});

	it("404 for unknown or unsafe keys", async () => {
		const unknown = await f.call("/v1/files/logos/x/none.png");
		expect(unknown.status).toBe(404);
		await unknown.text();
		const unsafe = await f.call("/v1/files/logos/..%2F..%2Fetc");
		expect(unsafe.status).toBe(404);
		await unsafe.text();
	});
});
