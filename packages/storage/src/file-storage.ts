export type StoredFile = {
	key: string;
	contentType: string;
	size: number;
};

export type FileContent = {
	body: Uint8Array;
	contentType: string;
};

/**
 * Where uploaded files live (store logos, layout logos). Keys are relative
 * paths such as `logos/<organizationId>/<uuid>.png`; the API serves them.
 */
export interface FileStorage {
	put(key: string, body: Uint8Array, contentType: string): Promise<StoredFile>;
	get(key: string): Promise<FileContent | null>;
	delete(key: string): Promise<void>;
}

const SAFE_KEY = /^[a-z0-9][a-z0-9/_.-]{0,250}$/i;

/** Keys never climb out of the storage root and never carry odd characters. */
export function isSafeKey(key: string): boolean {
	return (
		SAFE_KEY.test(key) &&
		!key.split("/").some((part) => part === ".." || part === "" || part === ".")
	);
}
