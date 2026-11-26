import { aiError } from "../ai-error";
import { parseJsonOutput } from "../json-output";
import type { JsonRequest, TextModel, TextRequest } from "../text-model";

type Reply = string | Error | ((request: TextRequest) => string);

/**
 * Model for tests: answers from a queue (or a default), records every request.
 * Never calls a real provider.
 */
export class FakeTextModel implements TextModel {
	readonly provider = "fake";
	readonly model = "fake-model";
	readonly requests: TextRequest[] = [];
	private readonly queue: Reply[] = [];

	constructor(private fallback: Reply | null = null) {}

	isConfigured() {
		return true;
	}

	/** Next answer (text, JSON string, error or a function of the request). */
	reply(...replies: Reply[]) {
		this.queue.push(...replies);
		return this;
	}

	/** Answer used when the queue is empty. */
	always(reply: Reply) {
		this.fallback = reply;
		return this;
	}

	async generateText(request: TextRequest): Promise<string> {
		this.requests.push(request);
		const next = this.queue.shift() ?? this.fallback;
		if (next === null) throw aiError("ai_empty_response");
		if (next instanceof Error) throw next;
		return typeof next === "function" ? next(request) : next;
	}

	async generateJson<T>(request: JsonRequest<T>): Promise<T> {
		return parseJsonOutput(await this.generateText(request), request.schema);
	}
}
