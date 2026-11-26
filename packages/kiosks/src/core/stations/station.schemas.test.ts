import { describe, expect, it } from "bun:test";
import {
	INVALID_DEVICE,
	stationActivationInputSchema,
	stationCredentialsSchema,
} from "./station.schemas";

const installationId = "0198a8d1-7f00-7000-8000-000000000001";

describe("stationActivationInputSchema", () => {
	it("accepts a code, a uuid and a 64-hex secret", () => {
		expect(
			stationActivationInputSchema.parse({
				code: " ABCD ",
				installationId,
				secret: "f".repeat(64),
			}).code,
		).toBe("ABCD");
	});

	it("explains an invalid device identity", () => {
		const result = stationActivationInputSchema.safeParse({
			code: "",
			installationId: "x",
			secret: "z",
		});
		expect(result.error?.issues.map((i) => i.message)).toEqual([
			"Informe o código de instalação.",
			INVALID_DEVICE,
			INVALID_DEVICE,
		]);
	});
});

describe("stationCredentialsSchema", () => {
	it("validates the headers' shape", () => {
		expect(
			stationCredentialsSchema.safeParse({
				installationId,
				secret: "0".repeat(64),
			}).success,
		).toBe(true);
		expect(stationCredentialsSchema.safeParse({ installationId }).success).toBe(
			false,
		);
	});
});
