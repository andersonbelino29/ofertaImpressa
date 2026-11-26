export interface SecondaryStorage {
	get(key: string): Promise<string | null>;
	getAndDelete(key: string): Promise<string | null>;
	increment(key: string, ttlSeconds: number): Promise<number>;
	set(key: string, value: string, ttlSeconds?: number): Promise<void>;
	delete(key: string): Promise<void>;
}
