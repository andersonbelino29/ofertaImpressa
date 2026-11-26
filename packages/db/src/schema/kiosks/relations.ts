import { defineRelationsPart } from "drizzle-orm";

import { kioskLayouts } from "./kiosk-layouts";
import { kioskInstallations, kioskPairingCodes } from "./kiosk-stations";
import { kiosks } from "./kiosks";

export const kioskRelations = defineRelationsPart(
	{ kiosks, kioskLayouts, kioskInstallations, kioskPairingCodes },
	(r) => ({
		kiosks: {
			layouts: r.many.kioskLayouts({
				from: r.kiosks.id,
				to: r.kioskLayouts.kioskId,
			}),
			installation: r.one.kioskInstallations({
				from: r.kiosks.id,
				to: r.kioskInstallations.kioskId,
			}),
			pairingCode: r.one.kioskPairingCodes({
				from: r.kiosks.id,
				to: r.kioskPairingCodes.kioskId,
			}),
		},
	}),
);
