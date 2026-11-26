import { createParser } from "nuqs";

/** Comma-separated list in the URL (`?status=active,inactive`), like the API filters. */
export const parseAsCsv = createParser<string[]>({
	parse: (value) =>
		value
			.split(",")
			.map((v) => v.trim())
			.filter(Boolean),
	serialize: (values) => values.join(","),
	eq: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]),
});
