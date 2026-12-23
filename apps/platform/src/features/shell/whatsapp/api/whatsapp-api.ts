import type { ApiClient, Envelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import type {
	WhatsappConnectSession,
	WhatsappMode,
	WhatsappStatus,
	WhatsappTemplate,
	WhatsappTemplateInput,
} from "../model/types";

export const whatsappKeys = {
	all: ["communication", "whatsapp"] as const,
	status: ["communication", "whatsapp", "status"] as const,
	templates: ["communication", "whatsapp", "templates"] as const,
};

const data = <T>(body: Envelope<T>) => body.data;

/** Typed calls of `/v1/whatsapp` (communication). */
export function createWhatsappApi(platform: ApiClient = platformApi) {
	return {
		status: () =>
			platform.get<Envelope<WhatsappStatus>>("/v1/whatsapp").then(data),
		connectSession: (mode: WhatsappMode) =>
			platform
				.post<Envelope<WhatsappConnectSession>>(
					"/v1/whatsapp/connect-session",
					{ mode },
				)
				.then(data),
		/** The API answers with the new status; the screen refetches it instead. */
		disconnect: () => platform.delete("/v1/whatsapp"),
		templates: () =>
			platform
				.get<Envelope<WhatsappTemplate[]>>("/v1/whatsapp/templates")
				.then(data),
		createTemplate: (body: WhatsappTemplateInput) =>
			platform
				.post<Envelope<WhatsappTemplate>>("/v1/whatsapp/templates", body)
				.then(data),
		syncTemplates: () =>
			platform
				.post<Envelope<WhatsappTemplate[]>>("/v1/whatsapp/templates/sync", {})
				.then(data),
		deleteTemplate: (id: string) =>
			platform.delete(`/v1/whatsapp/templates/${id}`),
	};
}

export const whatsappApi = createWhatsappApi();
