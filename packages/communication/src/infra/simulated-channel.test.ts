import { describe, expect, it } from "bun:test";
import { createSimulatedMessageChannel } from "./simulated-channel";

describe("simulated channel", () => {
	it("marks every message as sent", async () => {
		const channel = createSimulatedMessageChannel();
		expect(channel.name).toBe("simulated");
		expect(
			await channel.deliver("o", [
				{ contactId: "a", whatsapp: "11987654321", body: "Oi" },
				{ contactId: "b", whatsapp: "11987654322", body: "Oi" },
			]),
		).toEqual(["sent", "sent"]);
	});
});
