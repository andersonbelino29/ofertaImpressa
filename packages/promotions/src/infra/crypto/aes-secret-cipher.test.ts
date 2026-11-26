import { describe, expect, it } from "bun:test";
import { createAesSecretCipher } from "./aes-secret-cipher";

const SECRET = "x".repeat(32);

describe("createAesSecretCipher", () => {
	it("encrypts with a new iv each time and decrypts back", async () => {
		const cipher = createAesSecretCipher(SECRET);
		const a = await cipher.encrypt("8270n@senha");
		const b = await cipher.encrypt("8270n@senha");
		expect(a).not.toBe(b);
		expect(a).toStartWith("v1.");
		expect(a).not.toContain("senha");
		expect(await cipher.decrypt(a)).toBe("8270n@senha");
	});

	it("cannot read a value encrypted with another secret", async () => {
		const value = await createAesSecretCipher(SECRET).encrypt("secret");
		await expect(
			createAesSecretCipher("y".repeat(32)).decrypt(value),
		).rejects.toThrow();
	});

	it("rejects an unknown format", async () => {
		await expect(
			createAesSecretCipher(SECRET).decrypt("plain"),
		).rejects.toThrow("Unknown secret format");
	});
});
