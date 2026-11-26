import { normalizeMobile } from "@offer-hub/kernel";
import {
	CONTACT_NAME_MAX,
	CONTACT_NAME_MIN,
	mergeTags,
	splitTags,
} from "../contacts/contact";
import type { SheetRow } from "../ports";

export const CONTACT_IMPORT_MAX_ROWS = 5000;
export const CONTACT_IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const CONTACT_IMPORT_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

export const CONTACT_IMPORT_MESSAGES = {
	file: "Envie uma planilha .xlsx, .xls ou .csv.",
	tooLarge: "Envie uma planilha de até 5 MB.",
	unreadable: "Não foi possível ler a planilha. Use o modelo padrão.",
	columns: "A planilha precisa das colunas NOME e WHATSAPP (ou TELEFONE).",
	tooManyRows: `Importe até ${CONTACT_IMPORT_MAX_ROWS} contatos por planilha.`,
	empty: "A planilha não tem contatos para importar.",
	name: `Nome ausente ou com menos de ${CONTACT_NAME_MIN} caracteres.`,
	whatsapp: "WhatsApp inválido: informe DDD + 9 dígitos.",
	duplicate: (row: number) =>
		`WhatsApp repetido na planilha (linha ${row}); tags somadas a ela.`,
} as const;

export type ImportRow = {
	/** Spreadsheet line (header = 1). */
	row: number;
	name: string;
	whatsapp: string;
	tags: string[];
};

export type SkippedRow = { row: number; reason: string };

/** Header → column kind, accent/case-insensitive (`NOME`, `Nome`, `TELEFONE`…). */
export type ColumnKind = "name" | "whatsapp" | "tags";

const fold = (value: string) =>
	value
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.trim()
		.toLowerCase();

const HEADERS: Record<string, ColumnKind> = {
	nome: "name",
	name: "name",
	whatsapp: "whatsapp",
	"whats app": "whatsapp",
	telefone: "whatsapp",
	celular: "whatsapp",
	tags: "tags",
	tag: "tags",
};

export function columnOf(header: string): ColumnKind | null {
	return HEADERS[fold(header)] ?? null;
}

export function hasFileExtension(filename: string): boolean {
	const lower = filename.toLowerCase();
	return CONTACT_IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

const text = (value: unknown) =>
	value === null || value === undefined ? "" : String(value).trim();

/** Whether the header row has the required columns (name and number). */
export function hasRequiredColumns(headers: string[]): boolean {
	const kinds = new Set(headers.map(columnOf));
	return kinds.has("name") && kinds.has("whatsapp");
}

/**
 * Sheet rows → contacts to import. A row needs a name (≥ 3 chars, cut at 80)
 * and a valid mobile number; the same number twice keeps the first row and
 * merges the tags. Rows with nothing in them are ignored silently.
 */
export function parseContactRows(rows: SheetRow[]): {
	valid: ImportRow[];
	skipped: SkippedRow[];
} {
	const valid: ImportRow[] = [];
	const skipped: SkippedRow[] = [];
	const byNumber = new Map<string, ImportRow>();

	rows.forEach((raw, index) => {
		const row = index + 2;
		const cells: Record<ColumnKind, string> = {
			name: "",
			whatsapp: "",
			tags: "",
		};
		for (const [header, value] of Object.entries(raw)) {
			const kind = columnOf(header);
			if (kind && !cells[kind]) cells[kind] = text(value);
		}
		if (!cells.name && !cells.whatsapp && !cells.tags) return;

		const name = cells.name
			.replace(/\s+/g, " ")
			.slice(0, CONTACT_NAME_MAX)
			.trim();
		if (name.length < CONTACT_NAME_MIN) {
			skipped.push({ row, reason: CONTACT_IMPORT_MESSAGES.name });
			return;
		}
		const whatsapp = normalizeMobile(cells.whatsapp);
		if (!whatsapp) {
			skipped.push({ row, reason: CONTACT_IMPORT_MESSAGES.whatsapp });
			return;
		}
		const tags = mergeTags([], splitTags(cells.tags));
		const first = byNumber.get(whatsapp);
		if (first) {
			first.tags = mergeTags(first.tags, tags);
			skipped.push({
				row,
				reason: CONTACT_IMPORT_MESSAGES.duplicate(first.row),
			});
			return;
		}
		const parsed = { row, name, whatsapp, tags };
		byNumber.set(whatsapp, parsed);
		valid.push(parsed);
	});

	return { valid, skipped };
}
