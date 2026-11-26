import { describe, expect, it } from "bun:test";
import { z } from "zod";
import { FakeTextModel } from "./fake-text-model";

describe("FakeTextModel", () => {
	it("answers from the queue, then the default, and records requests", async () => {
		const model = new FakeTextModel().reply("a", (r) => `eco ${r.prompt}`);
		model.always('{"n":1}');
		expect(model.isConfigured()).toBe(true);
		expect(await model.generateText({ prompt: "1" })).toBe("a");
		expect(await model.generateText({ prompt: "2" })).toBe("eco 2");
		expect(
			await model.generateJson({
				prompt: "3",
				schema: z.object({ n: z.number() }),
			}),
		).toEqual({ n: 1 });
		expect(model.requests.map((r) => r.prompt)).toEqual(["1", "2", "3"]);
	});

	it("throws queued errors and fails when nothing is configured", async () => {
		const model = new FakeTextModel().reply(new Error("boom"));
		await expect(model.generateText({ prompt: "x" })).rejects.toThrow("boom");
		await expect(model.generateText({ prompt: "x" })).rejects.toMatchObject({
			code: "ai_empty_response",
		});
	});
});
