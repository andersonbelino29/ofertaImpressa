/** `Mercado São João` → `mercado-sao-joao`; `loja` when nothing is left. */
export function slugify(name: string): string {
	const slug = name
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60)
		.replace(/-+$/g, "");
	return slug || "loja";
}

/** First of `base`, `base-2`, `base-3`… that `taken` doesn't have. */
export function uniqueSlug(base: string, taken: ReadonlySet<string>): string {
	let candidate = base;
	let n = 1;
	while (taken.has(candidate)) candidate = `${base}-${++n}`;
	return candidate;
}
