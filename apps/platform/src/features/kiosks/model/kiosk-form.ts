import {
	KIOSK_DEFAULTS,
	KIOSK_ORIENTATIONS,
	type KioskInput,
	PRINTER_MODELS,
} from "@offer-hub/kiosks";
import { z } from "zod";
import type { Kiosk } from "./types";

/** Same rules as the API (`kioskInputSchema`), with the screen's messages. */
export function kioskFormSchema(m: {
	name: string;
	nameMax: string;
	store: string;
	inches: string;
}) {
	return z.object({
		name: z.string().trim().min(1, m.name).max(40, m.nameMax),
		storeId: z.string().min(1, m.store),
		printerModel: z.enum(PRINTER_MODELS),
		screenInches: z
			.string()
			.trim()
			.refine((value) => {
				const n = Number(value.replace(",", "."));
				return value !== "" && Number.isFinite(n) && n >= 7 && n <= 100;
			}, m.inches),
		orientation: z.enum(KIOSK_ORIENTATIONS),
		paperWidth: z.enum(["58", "80"]),
	});
}

export type KioskFormValues = z.infer<ReturnType<typeof kioskFormSchema>>;

export const KIOSK_FORM_FIELDS = [
	"name",
	"storeId",
	"printerModel",
	"screenInches",
	"orientation",
	"paperWidth",
] as const;

export function emptyKioskForm(storeId = ""): KioskFormValues {
	return {
		name: "",
		storeId,
		printerModel: KIOSK_DEFAULTS.printerModel,
		screenInches: String(KIOSK_DEFAULTS.screenInches).replace(".", ","),
		orientation: KIOSK_DEFAULTS.orientation,
		paperWidth: String(KIOSK_DEFAULTS.paperWidth) as "80",
	};
}

export function kioskToForm(kiosk: Kiosk): KioskFormValues {
	return {
		name: kiosk.name,
		storeId: kiosk.storeId,
		printerModel: kiosk.printerModel,
		screenInches: String(kiosk.screenInches).replace(".", ","),
		orientation: kiosk.orientation,
		paperWidth: String(kiosk.paperWidth) as "58" | "80",
	};
}

export function toKioskInput(values: KioskFormValues): KioskInput {
	return {
		name: values.name.trim(),
		storeId: values.storeId,
		printerModel: values.printerModel,
		screenInches: Number(values.screenInches.replace(",", ".")),
		orientation: values.orientation,
		paperWidth: values.paperWidth === "58" ? 58 : 80,
	};
}
