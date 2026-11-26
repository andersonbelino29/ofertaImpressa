import { DomainError } from "@offer-hub/kernel";
import type {
	NormalizationService,
	NormalizedItems,
} from "../normalization/normalization.service";
import type { ReportReader, SheetReader, UploadedFile } from "../ports";
import { type ImportedPromotion, postProcessReport } from "./erp-report";
import { parseOfferSheet } from "./spreadsheet";

const MB = 1024 * 1024;
export const SPREADSHEET_MAX_BYTES = 5 * MB;
export const REPORT_MAX_BYTES = 15 * MB;
export const SPREADSHEET_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

export const IMPORT_MESSAGES = {
	spreadsheetType: "Envie uma planilha .xlsx, .xls ou .csv.",
	spreadsheetSize: "A planilha deve ter no máximo 5 MB.",
	spreadsheetEmpty: "Nenhum item foi encontrado na planilha.",
	reportType: "Envie um relatório em PDF.",
	reportSize: "O relatório deve ter no máximo 15 MB.",
	reportEmpty: "Nenhuma promoção foi identificada no relatório.",
} as const;

function invalidFile(message: string, code: string) {
	return new DomainError("invalid_input", message, {
		fix: message,
		errors: [{ path: "file", message, code }],
	});
}

const extensionOf = (name: string) => {
	const dot = name.lastIndexOf(".");
	return dot === -1 ? "" : name.slice(dot).toLowerCase();
};

export function isSpreadsheet(file: Pick<UploadedFile, "name">): boolean {
	return (SPREADSHEET_EXTENSIONS as readonly string[]).includes(
		extensionOf(file.name),
	);
}

export function isPdf(file: Pick<UploadedFile, "name" | "type">): boolean {
	return file.type === "application/pdf" || extensionOf(file.name) === ".pdf";
}

export type ImportServiceDeps = {
	sheets: SheetReader;
	reports: ReportReader;
	normalization: NormalizationService;
};

/** Spreadsheet and ERP report (PDF) → items/promotions to review before publishing. */
export class ImportService {
	constructor(private readonly deps: ImportServiceDeps) {}

	async importSpreadsheet(file: UploadedFile): Promise<NormalizedItems> {
		if (!isSpreadsheet(file))
			throw invalidFile(IMPORT_MESSAGES.spreadsheetType, "type");
		if (file.size > SPREADSHEET_MAX_BYTES)
			throw invalidFile(IMPORT_MESSAGES.spreadsheetSize, "too_large");
		const items = parseOfferSheet(await this.deps.sheets.readRows(file));
		if (items.length === 0)
			throw invalidFile(IMPORT_MESSAGES.spreadsheetEmpty, "empty");
		return this.deps.normalization.normalizeItems(items);
	}

	async importErpReport(
		file: UploadedFile,
	): Promise<{ promotions: ImportedPromotion[] }> {
		if (!isPdf(file)) throw invalidFile(IMPORT_MESSAGES.reportType, "type");
		if (file.size > REPORT_MAX_BYTES)
			throw invalidFile(IMPORT_MESSAGES.reportSize, "too_large");
		const promotions = postProcessReport(
			await this.deps.reports.readReport(file),
		);
		if (promotions.length === 0)
			throw new DomainError("unprocessable", IMPORT_MESSAGES.reportEmpty, {
				status: 422,
				fix: IMPORT_MESSAGES.reportEmpty,
			});
		return { promotions };
	}
}
