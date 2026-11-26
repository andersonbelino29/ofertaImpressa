import { problemSchema } from "./problem.schema";

/**
 * `response` entries for Problem statuses, e.g. `problemResponses(404, 409)`.
 * Spread them into a route's `response` so OpenAPI documents the errors.
 */
export function problemResponses<const S extends number>(...statuses: S[]) {
	return Object.fromEntries(
		statuses.map((status) => [status, problemSchema]),
	) as {
		[K in S]: typeof problemSchema;
	};
}

/** Errors any authenticated route can return: 401 and 403. */
export const authErrorResponses = problemResponses(401, 403);

/** Authenticated route with input (body/query): 400, 401 and 403. */
export const inputErrorResponses = problemResponses(400, 401, 403);
