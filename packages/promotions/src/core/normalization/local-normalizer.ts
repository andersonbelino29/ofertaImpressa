/** Abbreviations of supermarket ERPs (MVP dictionary). */
const DICTIONARY: [RegExp, string][] = [
	[/\bREFR\b/gi, "Refrigerante"],
	[/\bCERV\b/gi, "Cerveja"],
	[/\bHEIN\b/gi, "Heineken"],
	[/\bLN\b/gi, "Long Neck"],
	[/\bLT\b/gi, "Lata"],
	[/\bBOV\b/gi, "Bovina"],
	[/\bRESF\b/gi, "Resfriada"],
	[/\bFGO\b/gi, "Frango"],
	[/\bPCT\b/gi, "Pacote"],
	[/\bPARB\b/gi, "Parboilizado"],
	[/\bBEB\.\s*LAC\.?(?=\s|$)/gi, "Bebida Láctea"],
	[/\bC\/SAL\b/gi, "Com Sal"],
	[/\bS\/SAL\b/gi, "Sem Sal"],
	[/\bMUSS\b/gi, "Mussarela"],
];

/**
 * Local normalizer (no AI): expands the dictionary abbreviations, collapses
 * spaces and applies Title Case. `"CERV HEIN LN 330ML"` → `"Cerveja Heineken Long Neck 330ml"`.
 */
export function normalizeDescription(value: string): string {
	let text = value;
	for (const [pattern, replacement] of DICTIONARY)
		text = text.replace(pattern, replacement);
	return text
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase()
		.replace(
			/(^|\s)(\S)/g,
			(_, space: string, first: string) => `${space}${first.toUpperCase()}`,
		);
}
