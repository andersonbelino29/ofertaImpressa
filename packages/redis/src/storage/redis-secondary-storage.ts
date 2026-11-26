import type { RedisClient } from "../client/create-redis";
import type { KeyValueStorage } from "./key-value-storage";
import { INCREMENT_WITH_TTL } from "./scripts";

export type RedisStorageClient = Pick<
	RedisClient,
	"get" | "getdel" | "set" | "del" | "eval"
>;

export type RedisSecondaryStorageOptions = {
	prefix?: string;
};

export function createRedisSecondaryStorage(
	redis: RedisStorageClient,
	options: RedisSecondaryStorageOptions = {},
): KeyValueStorage {
	const prefix = options.prefix ?? "ofertahub:auth:";
	const k = (key: string) => `${prefix}${key}`;

	return {
		get: (key) => redis.get(k(key)),
		getAndDelete: (key) => redis.getdel(k(key)),
		async increment(key, ttlSeconds) {
			const value = await redis.eval(
				INCREMENT_WITH_TTL,
				1,
				k(key),
				Math.max(1, Math.ceil(ttlSeconds)),
			);
			return Number(value);
		},
		async set(key, value, ttlSeconds) {
			if (ttlSeconds && ttlSeconds > 0) {
				await redis.set(k(key), value, "EX", Math.ceil(ttlSeconds));
				return;
			}
			await redis.set(k(key), value);
		},
		async delete(key) {
			await redis.del(k(key));
		},
	};
}
