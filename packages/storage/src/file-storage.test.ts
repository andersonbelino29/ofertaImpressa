import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isSafeKey } from "./file-storage";
import { createLocalFileStorage } from "./local-file-storage";
import { MemoryFileStorage } from "./memory-file-storage";

describe("isSafeKey", () => {
	it("accepts relative keys and refuses traversal or odd characters", () => {
		expect(isSafeKey("logos/org/a.png")).toBe(true);
		expect(isSafeKey("../etc/passwd")).toBe(false);
		expect(isSafeKey("logos//a.png")).toBe(false);
		expect(isSafeKey("logos/./a.png")).toBe(false);
		expect(isSafeKey("/abs.png")).toBe(false);
		expect(isSafeKey("a b.png")).toBe(false);
	});
});

const dir = mkdtempSync(join(tmpdir(), "ofertahub-storage-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const suites = [
	["local disk", () => createLocalFileStorage(dir)],
	["memory", () => new MemoryFileStorage()],
] as const;

describe.each(suites)("FileStorage (%s)", (_name, create) => {
	const storage = create();
	const body = new Uint8Array([1, 2, 3]);

	it("puts, gets and deletes", async () => {
		expect(await storage.put("logos/o/a.png", body, "image/png")).toEqual({
			key: "logos/o/a.png",
			contentType: "image/png",
			size: 3,
		});
		const read = await storage.get("logos/o/a.png");
		expect(read?.contentType).toBe("image/png");
		expect([...(read?.body ?? [])]).toEqual([1, 2, 3]);
		await storage.delete("logos/o/a.png");
		expect(await storage.get("logos/o/a.png")).toBeNull();
	});

	it("refuses unsafe keys", async () => {
		await expect(storage.put("../x", body, "image/png")).rejects.toThrow();
	});
});

describe("createLocalFileStorage", () => {
	it("refuses unsafe keys on read and delete too", async () => {
		const storage = createLocalFileStorage(dir);
		await expect(storage.get("../x")).rejects.toThrow();
		await expect(storage.delete("../x")).rejects.toThrow();
	});
});
