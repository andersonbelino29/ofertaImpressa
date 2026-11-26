import { z } from "zod";
import { createApi } from "../app/create-api";
import { AppError } from "../errors/app-error";
import { decodeCursor } from "../pagination/cursor";
import { pageQuerySchema } from "../pagination/page-query.schema";
import { paginate } from "../pagination/paginate";
import { created, list, noContent, ok } from "../responses/respond";

export class DomainError extends Error {
	override name = "DomainError";
	constructor(
		readonly code: string,
		message: string,
	) {
		super(message);
	}
}

export const quietTelemetry = { drain: () => {} };

export type Handler = { handle(request: Request): Promise<Response> };

export const call = (target: Handler, path: string, init?: RequestInit) =>
	target.handle(new Request(`http://localhost${path}`, init));

export function buildTestApp(options: { failingCheck?: boolean } = {}) {
	const items = Array.from({ length: 5 }, (_, i) => ({ id: `item-${i + 1}` }));
	return createApi({
		name: "test-api",
		version: "1.2.3",
		telemetry: quietTelemetry,
		checks: [
			{ name: "db", check: async () => {} },
			{
				name: "redis",
				timeoutMs: 50,
				check: () =>
					options.failingCheck
						? new Promise((resolve) => setTimeout(resolve, 500))
						: Promise.resolve(),
			},
		],
	})
		.get("/item", () => ok({ id: "1" }))
		.post("/item", () => created({ id: "2" }))
		.delete("/item", () => noContent())
		.get(
			"/items",
			({ query }) => {
				const after = query.cursor
					? decodeCursor(query.cursor, z.object({ id: z.string() })).id
					: undefined;
				const start = after ? items.findIndex((i) => i.id === after) + 1 : 0;
				const rows = items.slice(start, start + query.limit + 1);
				return list(paginate(rows, query.limit, (row) => ({ id: row.id })));
			},
			{ query: pageQuerySchema },
		)
		.post("/validate", ({ body }) => ok(body), {
			body: z.object({ name: z.string().min(3), age: z.number().int() }),
		})
		.get("/conflict", () => {
			throw AppError.conflict("Already exists");
		})
		.get("/domain", () => {
			throw new DomainError("not_found", "Store not found");
		})
		.get("/crash", () => {
			throw new Error("db password=hunter2 leaked in message");
		});
}
