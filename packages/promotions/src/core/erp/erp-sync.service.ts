import { addDays, localDate } from "@offer-hub/kernel";
import type {
	Clock,
	ErpConnectionRepository,
	EventPublisher,
	UnitOfWork,
} from "../ports";
import type { PromotionItem } from "../promotions/promotion";
import type { ErpService } from "./erp.service";
import type { ErpImportedPromotion } from "./erp-promotions";

export const SYNC_LOOKAHEAD_DAYS = 7;

export type ErpSyncServiceDeps = {
	erp: ErpService;
	connections: ErpConnectionRepository;
	uow: UnitOfWork;
	events: EventPublisher;
	clock: Clock;
	newId: () => string;
};

export type ErpSyncResult = {
	organizationId: string;
	created: number;
	updated: number;
	skipped: number;
	warning: string | null;
};

const toItems = (entry: ErpImportedPromotion): PromotionItem[] =>
	entry.items.map((item, position) => ({
		position,
		sku: item.sku,
		originalDescription: item.originalDescription,
		description: item.description,
		category: item.category,
		priceCents: item.priceCents,
		unit: item.unit,
	}));

/** Default Sysmo window: today through today + 7 days (Brasília). */
export function defaultSyncPeriod(now: Date): { from: string; to: string } {
	const from = localDate(now);
	return { from, to: addDays(from, SYNC_LOOKAHEAD_DAYS) };
}

/**
 * Reads the ERP and writes new offers as pending approval. Approved
 * copies of the same external code are left alone.
 */
export class ErpSyncService {
	constructor(private readonly deps: ErpSyncServiceDeps) {}

	/** Organizations with the Sysmo integration on and at least one store. */
	async listReady(): Promise<
		{ organizationId: string; syncRequestedAt: Date | null }[]
	> {
		const connections = await this.deps.connections.listReady();
		return connections.map((connection) => ({
			organizationId: connection.organizationId,
			syncRequestedAt: connection.syncRequestedAt,
		}));
	}

	async syncOrganization(organizationId: string): Promise<ErpSyncResult> {
		const period = defaultSyncPeriod(this.deps.clock.now());
		const imported = await this.deps.erp.importPromotions(
			organizationId,
			period,
		);
		const now = this.deps.clock.now();
		let created = 0;
		let updated = 0;
		let skipped = 0;

		await this.deps.uow.run(async (repos) => {
			for (const entry of imported.promotions) {
				const items = toItems(entry);
				let groupId: string | null = null;
				for (const storeId of entry.storeIds) {
					const existing = await repos.promotions.findByExternalCode(
						organizationId,
						storeId,
						entry.externalCode,
					);
					if (existing?.approval === "approved") {
						skipped += 1;
						continue;
					}
					if (existing) {
						await repos.promotions.update(
							organizationId,
							existing.id,
							{
								name: entry.name,
								startsOn: entry.startsOn,
								endsOn: entry.endsOn,
								updatedAt: now,
							},
							items,
						);
						groupId = existing.groupId;
						updated += 1;
						continue;
					}
					groupId ??= this.deps.newId();
					await repos.promotions.insert(
						{
							organizationId,
							storeId,
							groupId,
							name: entry.name,
							startsOn: entry.startsOn,
							endsOn: entry.endsOn,
							enabled: false,
							disabledAt: now,
							source: "erp_api",
							externalCode: entry.externalCode,
							approval: "pending",
							createdAt: now,
							updatedAt: now,
						},
						items,
					);
					created += 1;
				}
			}
		});

		await this.deps.connections.clearSyncRequest(organizationId);
		return {
			organizationId,
			created,
			updated,
			skipped,
			warning: imported.warning,
		};
	}

	/**
	 * Syncs every ready organization in parallel. When `onlyRequested` is
	 * true, only connections with `syncRequestedAt` run.
	 */
	async syncReady(
		options: { onlyRequested?: boolean } = {},
	): Promise<ErpSyncResult[]> {
		const connections = await this.deps.connections.listReady();
		const selected = options.onlyRequested
			? connections.filter((c) => c.syncRequestedAt != null)
			: connections;
		return Promise.all(
			selected.map((connection) =>
				this.syncOrganization(connection.organizationId),
			),
		);
	}
}
