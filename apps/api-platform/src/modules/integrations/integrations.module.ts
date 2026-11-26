import type { TextModel } from "@offer-hub/ai";
import type { Auth } from "@offer-hub/auth";
import { integrationsRoutes } from "./integrations.routes";
import { integrationsTag } from "./integrations.tag";

export const integrationsTags = [integrationsTag];

/** `GET /v1/integrations/status` (Configurações › Integrações). */
export function integrationsModule(deps: { auth: Auth; ai: TextModel }) {
	return integrationsRoutes(deps);
}
