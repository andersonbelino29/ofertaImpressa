import { type FileContent, type FileStorage, isSafeKey } from "./file-storage";

/** Files in memory (tests, previews). */
export class MemoryFileStorage implements FileStorage {
	readonly files = new Map<string, FileContent>();

	async put(key: string, body: Uint8Array, contentType: string) {
		if (!isSafeKey(key)) throw new Error(`Invalid storage key: ${key}`);
		this.files.set(key, { body, contentType });
		return { key, contentType, size: body.byteLength };
	}

	async get(key: string) {
		return this.files.get(key) ?? null;
	}

	async delete(key: string) {
		this.files.delete(key);
	}
}
