import type { SecondaryStorage } from "./secondary-storage";

type Entry = { value: string; expiresAt?: number };

export type MemoryStorage = SecondaryStorage & {
	keys(): string[];
	clear(): void;
};

export function createMemoryStorage(
	now: () => number = Date.now,
): MemoryStorage {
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

	return {
		async get(key) {
			return read(key)?.value ?? null;
		},
		async getAndDelete(key) {
			const value = read(key)?.value ?? null;
			data.delete(key);
			return value;
		},
		async increment(key, ttlSeconds) {
			const current = read(key);
			const value = Number(current?.value ?? 0) + 1;
			data.set(key, {
				value: String(value),
				expiresAt: current ? current.expiresAt : now() + ttlSeconds * 1000,
			});
			return value;
		},
		async set(key, value, ttlSeconds) {
			data.set(key, {
				value,
				expiresAt:
					ttlSeconds && ttlSeconds > 0 ? now() + ttlSeconds * 1000 : undefined,
			});
		},
		async delete(key) {
			data.delete(key);
		},
		keys: () => [...data.keys()].filter((key) => read(key) !== null),
		clear: () => data.clear(),
	};
}
