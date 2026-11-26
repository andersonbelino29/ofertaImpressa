import { recordRequestError } from "@offer-hub/telemetry";
import { Elysia } from "elysia";
import { type ToProblemOptions, toProblem } from "./to-problem";

export function errorPlugin(options: ToProblemOptions = {}) {
	return new Elysia({ name: "ofertahub-errors" })
		.onError(({ error, code, set }) => {
			const { problem, headers } = toProblem(error, code, options);
			recordRequestError(error, { status: problem.status, code: problem.code });

			set.status = problem.status;
			return new Response(JSON.stringify(problem), {
				status: problem.status,
				headers: {
					...(set.headers as Record<string, string>),
					...headers,
					"content-type": "application/problem+json",
				},
			});
		})
		.as("global");
}
