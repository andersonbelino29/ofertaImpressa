import { describe, expect, it } from "bun:test";
import { pingRedis } from "../health/ping-redis";
import { createFakeRedis } from "../testing/fake-redis";
import { createRedisSecondaryStorage } from "./redis-secondary-storage";

function setup() {
	let now = 1_000_000;
	const fake = createFakeRedis(() => now);
	const storage = createRedisSecondaryStorage(fake.client, { prefix: "t:" });
	return {
		fake,
		storage,
		advance: (seconds: number) => {
			now += seconds * 1000;
		},
	};
}

describe("createRedisSecondaryStorage", () => {
	it("stores and reads values under the prefix", async () => {
		const { fake, storage } = setup();
		await storage.set("session-1", "value");
		expect(await storage.get("session-1")).toBe("value");
		expect(fake.keys()).toEqual(["t:session-1"]);
		expect(fake.ttl("t:session-1")).toBe(-1);
	});

	it("respects TTL in seconds", async () => {
		const { fake, storage, advance } = setup();
		await storage.set("session-1", "value", 60);
		expect(fake.ttl("t:session-1")).toBe(60);

		advance(59);
		expect(await storage.get("session-1")).toBe("value");

		advance(1);
		expect(await storage.get("session-1")).toBeNull();
	});

	it("treats non-positive TTL as no expiry", async () => {
		const { fake, storage } = setup();
		await storage.set("k", "v", 0);
		expect(fake.ttl("t:k")).toBe(-1);
	});

	it("deletes idempotently", async () => {
		const { storage } = setup();
		await storage.set("k", "v");
		await storage.delete("k");
		await storage.delete("k");
		expect(await storage.get("k")).toBeNull();
	});

	it("getAndDelete returns the value once", async () => {
		const { storage } = setup();
		await storage.set("k", "v");
		expect(await storage.getAndDelete("k")).toBe("v");
		expect(await storage.getAndDelete("k")).toBeNull();
	});

	it("increments with a fixed window TTL", async () => {
		const { fake, storage, advance } = setup();
		expect(await storage.increment("rl", 10)).toBe(1);
		advance(5);
		expect(await storage.increment("rl", 10)).toBe(2);
		expect(fake.ttl("t:rl")).toBe(5);
		advance(5);
		expect(await storage.increment("rl", 10)).toBe(1);
	});
});

describe("pingRedis", () => {
	it("resolves on PONG and throws otherwise", async () => {
		await expect(
			pingRedis({ ping: async () => "PONG" }),
		).resolves.toBeUndefined();
		await expect(
			pingRedis({ ping: async () => "NOPE" as "PONG" }),
		).rejects.toThrow("Unexpected PING reply");
	});
});
