import type { RedisStorageClient } from "../storage/redis-secondary-storage";

type Entry = { value: string; expiresAt?: number };

export function createFakeRedis(now: () => number = Date.now) {
	const data = new Map<string, Entry>();

	const read = (key: string) => {
		const entry = data.get(key);
		if (!entry) return null;
		if (entry.expiresAt !== undefined && entry.expiresAt <= now()) {
			data.delete(key);
			return null;
		}
		return entry;
	};

	const client = {
		async get(key: string) {
			return read(key)?.value ?? null;
		},
		async getdel(key: string) {
			const value = read(key)?.value ?? null;
			data.delete(key);
			return value;
		},
		async set(key: string, value: string, mode?: "EX", seconds?: number) {
			data.set(key, {
				value,
				expiresAt:
					mode === "EX" && seconds ? now() + seconds * 1000 : undefined,
			});
			return "OK";
		},
		async del(...keys: string[]) {
			let removed = 0;
			for (const key of keys) if (data.delete(key)) removed++;
			return removed;
		},
		async eval(_script: string, _numKeys: number, key: string, ttl: number) {
			const current = read(key);
			const value = Number(current?.value ?? 0) + 1;
			data.set(key, {
				value: String(value),
				expiresAt: current ? current.expiresAt : now() + Number(ttl) * 1000,
			});
			return value;
		},
		async ping() {
			return "PONG";
		},
	};

	return {
		client: client as unknown as RedisStorageClient & {
			ping(): Promise<"PONG">;
		},
		ttl(key: string) {
			const entry = read(key);
			if (!entry) return -2;
			if (entry.expiresAt === undefined) return -1;
			return Math.ceil((entry.expiresAt - now()) / 1000);
		},
		keys: () => [...data.keys()].filter((key) => read(key) !== null),
	};
}
