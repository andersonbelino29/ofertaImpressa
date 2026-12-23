import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDApiConnect } from "./dapi-connect";

const sdk = vi.hoisted(() => ({
	config: vi.fn(),
	start: vi.fn(),
}));

vi.mock("d-api-sdk/connect", () => ({
	DApiConnect: class {
		constructor(config: unknown) {
			sdk.config(config);
		}
		start(options: unknown) {
			return sdk.start(options);
		}
	},
}));

const SESSION = {
	publishableKey: "pk_live_x",
	mode: "coexistence" as const,
	webhookUrl: "https://api.example.com/v1/webhooks/dapi/abc",
	metadata: { organizationId: "o1" },
};

describe("openDApiConnect", () => {
	beforeEach(() => {
		sdk.config.mockClear();
		sdk.start.mockReset();
	});

	it("opens the popup with the session the API gave and returns only the number", async () => {
		sdk.start.mockResolvedValue({
			connectionId: "c1",
			phoneNumber: "+5511999990000",
			status: "connected",
			accessToken: "secret",
		});
		expect(await openDApiConnect(SESSION)).toEqual({
			phoneNumber: "+5511999990000",
		});
		expect(sdk.config).toHaveBeenCalledWith({ publishableKey: "pk_live_x" });
		expect(sdk.start).toHaveBeenCalledWith({
			mode: "coexistence",
			webhookUrl: SESSION.webhookUrl,
			metadata: { organizationId: "o1" },
		});
	});

	it("asks for the standard mode when ours is normal", async () => {
		sdk.start.mockResolvedValue({ phoneNumber: null });
		await openDApiConnect({ ...SESSION, mode: "normal" });
		expect(sdk.start).toHaveBeenCalledWith(
			expect.objectContaining({ mode: "standard" }),
		);
	});

	it("lets the SDK's failure through", async () => {
		sdk.start.mockRejectedValue(new Error("Conexão cancelada"));
		await expect(openDApiConnect(SESSION)).rejects.toThrow("Conexão cancelada");
	});
});
