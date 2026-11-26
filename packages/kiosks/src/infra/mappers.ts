import type {
	kioskInstallations,
	kioskJourneys,
	kioskLayouts,
	kioskPairingCodes,
	kiosks,
} from "@offer-hub/db/schema/kiosks";
import { DomainError } from "@offer-hub/kernel";
import type { Journey } from "../core/journeys/journey";
import type { Kiosk, PaperWidth, PrinterModel } from "../core/kiosks/kiosk";
import type { KioskLayout } from "../core/layouts/layout";
import type { Installation, PairingCode } from "../core/stations/station";

type KioskRow = typeof kiosks.$inferSelect;
type LayoutRow = typeof kioskLayouts.$inferSelect;
type PairingRow = typeof kioskPairingCodes.$inferSelect;
type InstallationRow = typeof kioskInstallations.$inferSelect;
type JourneyRow = typeof kioskJourneys.$inferSelect;

export function toKiosk(row: KioskRow): Kiosk {
	return {
		...row,
		printerModel: row.printerModel as PrinterModel,
		screenInches: Number(row.screenInches),
		paperWidth: (row.paperWidth === 58 ? 58 : 80) as PaperWidth,
	};
}

export function toLayout(row: LayoutRow): KioskLayout {
	return { ...row };
}

export function toPairingCode(row: PairingRow): PairingCode {
	return { ...row };
}

export function toInstallation(row: InstallationRow): Installation {
	return { ...row };
}

export function toJourney(row: JourneyRow): Journey {
	return { ...row };
}

const UNIQUE_FIELDS: Record<string, { field: string; message: string }> = {
	kiosks_code_uidx: { field: "code", message: "Código do Totem já utilizado." },
	kiosk_installations_installation_uidx: {
		field: "installationId",
		message: "Este equipamento já está vinculado a outro Totem.",
	},
	kiosk_installations_pkey: {
		field: "kioskId",
		message: "Totem já vinculado. Libere o equipamento pelo administrativo.",
	},
	kiosk_journeys_pkey: { field: "id", message: "Impressão já registrada." },
};

type PgError = { code?: string; constraint?: string; message?: string };

export function mapUniqueViolation(error: unknown): unknown {
	const pg = ((error as { cause?: unknown })?.cause ?? error) as PgError;
	if (pg?.code !== "23505") return error;
	const known = Object.entries(UNIQUE_FIELDS).find(
		([constraint]) =>
			pg.constraint === constraint || pg.message?.includes(constraint),
	);
	if (!known) return DomainError.conflict("Registro já existe.");
	return DomainError.conflict(known[1].message, { field: known[1].field });
}
