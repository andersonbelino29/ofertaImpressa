export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export type FetchJsonResult =
	| { ok: true; body: unknown }
	| { ok: false; reason: "timeout" | "error" };

/** GET returning parsed JSON, or why it failed. Never throws. */
export async function fetchJson(
	fetchFn: FetchFn,
	url: string,
	timeoutMs: number,
): Promise<FetchJsonResult> {
	try {
		const res = await fetchFn(url, {
			signal: AbortSignal.timeout(timeoutMs),
			headers: { accept: "application/json" },
		});
		if (!res.ok) return { ok: false, reason: "error" };
		return { ok: true, body: await res.json() };
	} catch (error) {
		const name = (error as { name?: string })?.name;
		return {
			ok: false,
			reason:
				name === "TimeoutError" || name === "AbortError" ? "timeout" : "error",
		};
	}
}
