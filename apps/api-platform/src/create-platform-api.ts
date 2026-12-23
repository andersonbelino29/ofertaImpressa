import type { TextModel } from "@offer-hub/ai";
import type { Auth } from "@offer-hub/auth";
import type { Database } from "@offer-hub/db";
import type { GeoService } from "@offer-hub/geo";
import {
	createApi,
	DEFAULT_ALLOWED_HEADERS,
	type HealthCheck,
} from "@offer-hub/http";
import { createApiDocs } from "@offer-hub/openapi";
import type { FileStorage } from "@offer-hub/storage";
import type { Areas } from "./areas";
import {
	analyticsModule,
	analyticsTags,
} from "./modules/analytics/analytics.module";
import { billingModule, billingTags } from "./modules/billing/billing.module";
import {
	communicationModule,
	communicationTags,
} from "./modules/communication/communication.module";
import { crmModule, crmTags } from "./modules/crm/crm.module";
import { filesModule, filesTags } from "./modules/files/files.module";
import { geoModule, geoTags } from "./modules/geo/geo.module";
import {
	integrationsModule,
	integrationsTags,
} from "./modules/integrations/integrations.module";
import { kiosksModule, kiosksTags } from "./modules/kiosks/kiosks.module";
import type { OpsCredentials } from "./modules/ops/auth/ops-session";
import { opsModule, opsTags } from "./modules/ops/ops.module";
import {
	promotionsModule,
	promotionsTags,
} from "./modules/promotions/promotions.module";
import {
	storeNetworkModule,
	storeNetworkTags,
} from "./modules/store-network/store-network.module";
import type { PlatformApiConfig } from "./platform-api-config";

const PLATFORM_API_DESCRIPTION = [
	"OfertaHub business API, always scoped to the caller's **active organization** (the market's account).",
	"",
	"- **Auth**: session cookie, `Authorization: Bearer <token>` (from api-auth) or an organization API key in `x-api-key`. The caller (`/v1/me`), members and API keys are served by api-auth.",
	"- **Totem station**: `/v1/station/*` authenticates the device with `x-station-id` + `x-station-secret` (from the pairing code), never a user session.",
	"- **Errors**: `application/problem+json` with `code`, `requestId` and `traceId`.",
	"- **Lists**: cursor pagination — `?limit=20&cursor=<meta.page.nextCursor>`; filters as CSV (`status=active,inactive`); `sort=field:asc|desc`.",
].join("\n");

/** The Totem device credential travels in these headers (see kiosks). */
export const STATION_HEADERS = ["x-station-id", "x-station-secret"];

export type PlatformApiDeps = {
	auth: Auth;
	areas: Areas;
	geo: GeoService;
	storage: FileStorage;
	ai: TextModel;
	checks: HealthCheck[];
	config: PlatformApiConfig;
	db: Database;
	ops: OpsCredentials;
};

export async function createPlatformApi({
	auth,
	areas,
	geo,
	storage,
	ai,
	checks,
	config,
	db,
	ops,
}: PlatformApiDeps) {
	return createApi({
		name: config.serviceName,
		version: config.version,
		environment: config.environment,
		cors: {
			origin: config.corsOrigin,
			allowedHeaders: [...DEFAULT_ALLOWED_HEADERS, ...STATION_HEADERS],
		},
		docs: await createApiDocs({
			title: "OfertaHub Platform API",
			version: config.version,
			environment: config.environment,
			publicUrl: config.publicUrl,
			description: PLATFORM_API_DESCRIPTION,
			tags: [
				...analyticsTags,
				...promotionsTags,
				...kiosksTags,
				...crmTags,
				...communicationTags,
				...storeNetworkTags,
				...geoTags,
				...filesTags,
				...billingTags,
				...integrationsTags,
				...opsTags,
			],
		}),
		checks,
	})
		.use(storeNetworkModule({ auth, storeNetwork: areas.storeNetwork }))
		.use(geoModule({ auth, geo }))
		.use(filesModule({ auth, storage, publicUrl: config.publicUrl }))
		.use(kiosksModule({ auth, kiosks: areas.kiosks }))
		.use(promotionsModule({ auth, promotions: areas.promotions }))
		.use(crmModule({ auth, crm: areas.crm }))
		.use(communicationModule({ auth, communication: areas.communication }))
		.use(analyticsModule({ auth, analytics: areas.analytics }))
		.use(billingModule({ auth, billing: areas.billing }))
		.use(integrationsModule({ auth, ai, communication: areas.communication }))
		.use(
			opsModule({
				db,
				billing: areas.billing,
				credentials: ops,
			}),
		);
}
