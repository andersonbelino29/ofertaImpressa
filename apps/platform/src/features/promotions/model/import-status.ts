import type { NormalizedItems } from "./types";

export type ImportStatus = {
	tone: "progress" | "success" | "warning" | "error";
	text: string;
};

type Translate = (
	key: string,
	values?: Record<string, string | number>,
) => string;

/** Status line after a spreadsheet import (keys of `Promotions.import`). */
export function importStatus(
	result: NormalizedItems,
	t: Translate,
): ImportStatus {
	if (result.warning)
		return { tone: "warning", text: t("warning", { warning: result.warning }) };
	if (result.model)
		return { tone: "success", text: t("done", { model: result.model }) };
	return { tone: "success", text: t("doneLocal") };
}
