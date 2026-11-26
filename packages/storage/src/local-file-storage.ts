import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { type FileStorage, isSafeKey } from "./file-storage";

function pathOf(root: string, key: string) {
	if (!isSafeKey(key)) throw new Error(`Invalid storage key: ${key}`);
	const full = resolve(root, key);
	if (!full.startsWith(resolve(root))) throw new Error("Key escapes the root");
	return full;
}

/** Files on disk under `root`, with the content type in a `.meta` sidecar. */
export function createLocalFileStorage(root: string): FileStorage {
	return {
		async put(key, body, contentType) {
			const path = pathOf(root, key);
			await mkdir(dirname(path), { recursive: true });
			await writeFile(path, body);
			await writeFile(`${path}.meta`, contentType);
			return { key, contentType, size: body.byteLength };
		},
		async get(key) {
			const path = pathOf(root, key);
			try {
				const [body, contentType] = await Promise.all([
					readFile(path),
					readFile(`${path}.meta`, "utf8"),
				]);
				return { body: new Uint8Array(body), contentType };
			} catch {
				return null;
			}
		},
		async delete(key) {
			const path = pathOf(root, key);
			await rm(path, { force: true });
			await rm(`${path}.meta`, { force: true });
		},
	};
}
