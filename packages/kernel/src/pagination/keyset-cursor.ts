import { z } from "zod";
import { DomainError } from "../errors/domain-error";
import { decodeCursor, encodeCursor } from "./cursor";

/**
 * Keyset cursor of a list: the sort value of the last row plus its id, so any
 * allowed sort paginates without repeats. The sort is part of the cursor: a
 * cursor from another sort is rejected (400) instead of skipping rows.
 */
const keysetSchema = z.tuple([z.string(), z.string(), z.uuid()]);

export type Keyset = { sort: string; value: string; id: string };

export function encodeKeyset({ sort, value, id }: Keyset): string {
	return encodeCursor([sort, value, id]);
}

export function decodeKeyset(cursor: string, sort: string): Keyset {
	const [cursorSort, value, id] = decodeCursor(cursor, keysetSchema);
	if (cursorSort !== sort) {
		throw new DomainError("invalid_input", "Cursor from another sort", {
			fix: "Start again without `cursor` after changing `sort`.",
			errors: [{ path: "cursor", message: "Cursor does not match the sort" }],
		});
	}
	return { sort: cursorSort, value, id };
}

export const sortKey = (sort: { field: string; direction: string }) =>
	`${sort.field}:${sort.direction}`;
