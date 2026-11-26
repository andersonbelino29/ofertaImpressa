import type { RedisClient } from "../client/create-redis";

export async function pingRedis(
	redis: Pick<RedisClient, "ping">,
): Promise<void> {
	const reply = await redis.ping();
	if (reply !== "PONG") {
		throw new Error(`Unexpected PING reply: ${reply}`);
	}
}
