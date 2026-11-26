import { metrics } from "./metrics";

const operationDuration = metrics.histogram(
	"app.operation.duration",
	"Duration of a business operation, by outcome",
	"ms",
);
const operationResult = metrics.counter(
	"app.operation.result",
	"Business operation outcomes, by operation and result",
);

export async function measureOperation<T>(
	operation: string,
	fn: () => Promise<T>,
): Promise<T> {
	const started = performance.now();
	try {
		const result = await fn();
		operationResult.add(1, { operation, result: "success" });
		return result;
	} catch (err) {
		operationResult.add(1, { operation, result: "error" });
		throw err;
	} finally {
		operationDuration.record(performance.now() - started, { operation });
	}
}
