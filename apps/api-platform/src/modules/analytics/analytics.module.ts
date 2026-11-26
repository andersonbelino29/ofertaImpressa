import type { AnalyticsModule } from "@offer-hub/analytics/module";
import type { Auth } from "@offer-hub/auth";
import { Elysia } from "elysia";
import { dashboardRoutes } from "./dashboard/dashboard.routes";
import { dashboardTag } from "./dashboard/dashboard.tag";
import { performanceRoutes } from "./performance/performance.routes";
import { performanceTag } from "./performance/performance.tag";
import { storeFlowsRoutes } from "./store-flows/store-flows.routes";
import { storeFlowsTag } from "./store-flows/store-flows.tag";

export const analyticsTags = [dashboardTag, performanceTag, storeFlowsTag];

export function analyticsModule(deps: {
	auth: Auth;
	analytics: AnalyticsModule;
}) {
	return new Elysia({ name: "analytics-module" })
		.use(dashboardRoutes(deps))
		.use(performanceRoutes(deps))
		.use(storeFlowsRoutes(deps));
}
