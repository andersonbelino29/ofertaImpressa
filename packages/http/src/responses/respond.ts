import { status } from "elysia";
import type { PageMeta } from "../schemas/page-meta.schema";
import { responseMeta } from "./response-meta";

export function ok<T>(data: T) {
	return { data, meta: responseMeta() };
}

export function created<T>(data: T) {
	return status(201, ok(data));
}

export function list<T>(result: { items: T[]; page: PageMeta }) {
	return { data: result.items, meta: { ...responseMeta(), page: result.page } };
}

export function noContent() {
	return new Response(null, { status: 204 });
}
