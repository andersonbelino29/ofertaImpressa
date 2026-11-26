import type { ErpImportProgress } from "@offer-hub/promotions";
import { ApiError, type Problem } from "@/lib/api/api-error";
import type { SysmoImport } from "./types";

type Translate = (
	key: string,
	values?: Record<string, string | number>,
) => string;

/** One line of the live Sysmo log. */
export function sysmoLogLine(event: ErpImportProgress, t: Translate): string {
	switch (event.step) {
		case "listing":
			return t("listing", { page: event.page });
		case "listed":
			return t("listed", { page: event.page, count: event.count });
		case "products":
			return t("products", {
				total: event.total,
				cached: event.cached,
				pending: event.pending,
			});
		case "product":
			return t(event.state, {
				code: event.code,
				index: event.index,
				total: event.total,
			});
		case "stopped":
			return t("stopped", { message: event.message });
	}
}

export type SysmoStreamLine =
	| { type: "progress"; progress: ErpImportProgress }
	| { type: "done"; data: SysmoImport }
	| {
			type: "error";
			status: number;
			code: string;
			title: string;
			fix?: string;
	  };

/** Complete lines of an NDJSON buffer; the last piece stays if it has no newline. */
export function takeSysmoLines(buffer: string): {
	lines: string[];
	rest: string;
} {
	const parts = buffer.split("\n");
	const rest = parts.pop() ?? "";
	return { lines: parts.filter((line) => line.trim().length > 0), rest };
}

/** Applies one NDJSON line: progress callback, the final import, or an error. */
export function applySysmoLine(
	line: string,
	onProgress: (event: ErpImportProgress) => void,
): SysmoImport | null {
	let event: SysmoStreamLine;
	try {
		event = JSON.parse(line) as SysmoStreamLine;
	} catch {
		throw new ApiError({
			code: "erp_invalid_response",
			title: "Resposta inválida do Sysmo.",
			status: 502,
		});
	}
	if (event.type === "progress") {
		onProgress(event.progress);
		return null;
	}
	if (event.type === "done") return event.data;
	if (event.type !== "error") {
		throw new ApiError({
			code: "erp_invalid_response",
			title: "Resposta inválida do Sysmo.",
			status: 502,
		});
	}
	const problem: Problem = {
		code: event.code,
		title: event.title,
		status: event.status,
		fix: event.fix,
	};
	throw new ApiError(problem);
}
