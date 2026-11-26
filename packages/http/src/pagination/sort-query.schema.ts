import { z } from "zod";

export type SortDirection = "asc" | "desc";
export type Sort<F extends string> = { field: F; direction: SortDirection };
type SortValue<F extends string> = `${F}:${SortDirection}`;

/**
 * Allow-listed `sort=field:asc|desc` query param. The schema only accepts the
 * listed values (anything else is a 400 with `errors[]`); `parse` turns the
 * value, or the default, into `{ field, direction }`.
 */
export function sortQuery<const F extends string>(
	fields: readonly [F, ...F[]],
	fallback: SortValue<F>,
) {
	const values = fields.flatMap((field) => [
		`${field}:asc`,
		`${field}:desc`,
	]) as [SortValue<F>, ...SortValue<F>[]];
	return {
		schema: z
			.enum(values)
			.optional()
			.describe(`\`field:asc|desc\`. Default \`${fallback}\`.`),
		parse(value: string | undefined): Sort<F> {
			const [field, direction] = (value ?? fallback).split(":");
			return { field: field as F, direction: direction as SortDirection };
		},
	};
}
