export const IMPORT_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;
export const IMPORT_ACCEPT = IMPORT_EXTENSIONS.join(",");
export const IMPORT_TEMPLATE_URL =
	"/modelos/OfertaHub_MODELO_Importacao_Contatos.xlsx";

/** Spreadsheets the import accepts, by extension (case-insensitive). */
export function isSpreadsheet(fileName: string) {
	const lower = fileName.toLowerCase();
	return IMPORT_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/** `12345` bytes → `12 KB`. */
export function formatFileSize(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
