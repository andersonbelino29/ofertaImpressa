const BRASILIA = "America/Sao_Paulo";
/** Brasília has no daylight saving time since 2019. */
const BRASILIA_OFFSET = "-03:00";

/** `27/10/2026 14:05` (Brasília). */
export function formatDateTime(iso: string, locale = "pt-BR") {
	return new Intl.DateTimeFormat(locale, {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: BRASILIA,
	})
		.format(new Date(iso))
		.replace(", ", " ");
}

/** `datetime-local` value (typed in Brasília time) → ISO; `null` when empty or invalid. */
export function localInputToIso(value: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
	const date = new Date(`${value}:00${BRASILIA_OFFSET}`);
	return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** ISO → `datetime-local` value in Brasília time (`2026-11-10T15:30`). */
export function isoToLocalInput(iso: string | null): string {
	if (!iso) return "";
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-CA", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hourCycle: "h23",
			timeZone: BRASILIA,
		})
			.formatToParts(new Date(iso))
			.map((part) => [part.type, part.value]),
	);
	return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export type MarkupSegment = {
	text: string;
	bold?: boolean;
	italic?: boolean;
	strike?: boolean;
	placeholder?: boolean;
};

const TOKEN = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|\[NOME\]|\[LOJA\])/g;

/**
 * WhatsApp markup of one line → segments: `*bold*`, `_italic_`, `~strike~`
 * and the `[NOME]`/`[LOJA]` placeholders (for the preview bubble).
 */
export function parseWhatsappLine(line: string): MarkupSegment[] {
	const segments: MarkupSegment[] = [];
	for (const part of line.split(TOKEN)) {
		if (!part) continue;
		if (part === "[NOME]" || part === "[LOJA]")
			segments.push({ text: part, placeholder: true });
		else if (/^\*.+\*$/.test(part))
			segments.push({ text: part.slice(1, -1), bold: true });
		else if (/^_.+_$/.test(part))
			segments.push({ text: part.slice(1, -1), italic: true });
		else if (/^~.+~$/.test(part))
			segments.push({ text: part.slice(1, -1), strike: true });
		else segments.push({ text: part });
	}
	return segments;
}

/** Example values the preview shows in place of the placeholders. */
export function previewText(
	body: string,
	values: { name: string; storeName: string },
): string {
	return body
		.replaceAll("[NOME]", values.name)
		.replaceAll("[LOJA]", values.storeName);
}

/** Default of the scheduling field: the next full hour, at least 30 min ahead. */
export function nextSlotInput(now: Date = new Date()): string {
	const slot = new Date(now.getTime() + 30 * 60_000);
	slot.setUTCMinutes(0, 0, 0);
	slot.setUTCHours(slot.getUTCHours() + 1);
	return isoToLocalInput(slot.toISOString());
}

/** `true` when the `datetime-local` value is a moment after `now`. */
export function isFutureInput(value: string, now: Date = new Date()): boolean {
	const iso = localInputToIso(value);
	return iso !== null && new Date(iso).getTime() > now.getTime();
}
