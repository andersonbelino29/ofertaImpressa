import Redis from "ioredis";

export type RedisClient = Redis;

export type RedisClientOptions = {
	connectionName?: string;
	onError?: (error: Error) => void;
};

function throttledWarning(intervalMs = 30_000) {
	let last = 0;
	return (error: Error) => {
		const now = Date.now();
		if (now - last < intervalMs) return;
		last = now;
		console.warn(`[redis] connection error: ${error.message}`);
	};
}

export function createRedis(
	url: string,
	options: RedisClientOptions = {},
): RedisClient {
	const redis = new Redis(url, {
		lazyConnect: true,
		maxRetriesPerRequest: 3,
		enableAutoPipelining: true,
		connectionName: options.connectionName,
	});
	redis.on("error", options.onError ?? throttledWarning());
	return redis;
}
