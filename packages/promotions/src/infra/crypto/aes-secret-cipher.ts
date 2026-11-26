import type { SecretCipher } from "../../core/ports";

const VERSION = "v1";
const encoder = new TextEncoder();

const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const fromBase64 = (text: string) =>
	new Uint8Array(Buffer.from(text, "base64"));

/**
 * AES-256-GCM with a key derived (HKDF-SHA256) from the server secret.
 * Output: `v1.<iv>.<ciphertext>` in base64. Changing the secret makes the
 * saved passwords unreadable (they must be typed again).
 */
export function createAesSecretCipher(secret: string): SecretCipher {
	const key = (async () => {
		const material = await crypto.subtle.importKey(
			"raw",
			encoder.encode(secret),
			"HKDF",
			false,
			["deriveKey"],
		);
		return crypto.subtle.deriveKey(
			{
				name: "HKDF",
				hash: "SHA-256",
				salt: encoder.encode("offer-hub"),
				info: encoder.encode("erp-connection-password"),
			},
			material,
			{ name: "AES-GCM", length: 256 },
			false,
			["encrypt", "decrypt"],
		);
	})();

	return {
		async encrypt(plain) {
			const iv = crypto.getRandomValues(new Uint8Array(12));
			const data = await crypto.subtle.encrypt(
				{ name: "AES-GCM", iv },
				await key,
				encoder.encode(plain),
			);
			return [VERSION, toBase64(iv), toBase64(new Uint8Array(data))].join(".");
		},
		async decrypt(cipher) {
			const [version, iv, data] = cipher.split(".");
			if (version !== VERSION || !iv || !data)
				throw new Error("Unknown secret format");
			const plain = await crypto.subtle.decrypt(
				{ name: "AES-GCM", iv: fromBase64(iv) },
				await key,
				fromBase64(data),
			);
			return new TextDecoder().decode(plain);
		},
	};
}
