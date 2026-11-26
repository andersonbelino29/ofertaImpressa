import type { Database } from "@offer-hub/db";
import {
	kioskInstallations,
	kioskPairingCodes,
} from "@offer-hub/db/schema/kiosks";
import { and, eq } from "drizzle-orm";
import type {
	InstallationRepository,
	PairingCodeRepository,
} from "../../core/ports";
import { mapUniqueViolation, toInstallation, toPairingCode } from "../mappers";

export function createPairingCodeRepository(
	db: Database,
): PairingCodeRepository {
	const ofKiosk = (organizationId: string, kioskId: string) =>
		and(
			eq(kioskPairingCodes.organizationId, organizationId),
			eq(kioskPairingCodes.kioskId, kioskId),
		);
	return {
		async findByHash(codeHash) {
			const [row] = await db
				.select()
				.from(kioskPairingCodes)
				.where(eq(kioskPairingCodes.codeHash, codeHash))
				.limit(1);
			return row ? toPairingCode(row) : null;
		},

		async upsert(code) {
			try {
				const [row] = await db
					.insert(kioskPairingCodes)
					.values(code)
					.onConflictDoUpdate({
						target: kioskPairingCodes.kioskId,
						set: {
							codeHash: code.codeHash,
							expiresAt: code.expiresAt,
							usedAt: null,
							createdAt: code.createdAt,
						},
					})
					.returning();
				return toPairingCode(row as typeof kioskPairingCodes.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async markUsed(organizationId, kioskId, at) {
			await db
				.update(kioskPairingCodes)
				.set({ usedAt: at })
				.where(ofKiosk(organizationId, kioskId));
		},

		async delete(organizationId, kioskId) {
			await db
				.delete(kioskPairingCodes)
				.where(ofKiosk(organizationId, kioskId));
		},
	};
}

export function createInstallationRepository(
	db: Database,
): InstallationRepository {
	const ofKiosk = (organizationId: string, kioskId: string) =>
		and(
			eq(kioskInstallations.organizationId, organizationId),
			eq(kioskInstallations.kioskId, kioskId),
		);
	return {
		async findByKiosk(organizationId, kioskId) {
			const [row] = await db
				.select()
				.from(kioskInstallations)
				.where(ofKiosk(organizationId, kioskId))
				.limit(1);
			return row ? toInstallation(row) : null;
		},

		async findByInstallationId(installationId) {
			const [row] = await db
				.select()
				.from(kioskInstallations)
				.where(eq(kioskInstallations.installationId, installationId))
				.limit(1);
			return row ? toInstallation(row) : null;
		},

		async insert(installation) {
			try {
				const [row] = await db
					.insert(kioskInstallations)
					.values(installation)
					.returning();
				return toInstallation(row as typeof kioskInstallations.$inferSelect);
			} catch (error) {
				throw mapUniqueViolation(error);
			}
		},

		async touch(organizationId, kioskId, at, appVersion) {
			await db
				.update(kioskInstallations)
				.set({ lastSeenAt: at, appVersion })
				.where(ofKiosk(organizationId, kioskId));
		},

		async delete(organizationId, kioskId) {
			await db
				.delete(kioskInstallations)
				.where(ofKiosk(organizationId, kioskId));
		},
	};
}
