import { unwrap } from "@/features/admin/lib/auth-action";
import type { Envelope, ListEnvelope } from "@/lib/api/api-client";
import { platformApi } from "@/lib/api/clients";
import { authClient } from "@/lib/auth-client";
import type { Company, companyFormToBody } from "../model/company-form";
import type { IntegrationsStatus } from "../model/integrations";
import type { OpeningHoursDay } from "../model/opening-hours";
import type { SessionItem } from "../model/profile";
import type { ErpConnection, sysmoFormToBody } from "../model/sysmo-form";

export const settingsKeys = {
	companies: ["settings", "companies"] as const,
	storeHours: (storeId: string) =>
		["settings", "store-hours", storeId] as const,
	integrations: ["settings", "integrations"] as const,
	erpConnection: ["settings", "erp-connection"] as const,
	sessions: ["settings", "sessions"] as const,
};

export const settingsApi = {
	/** The organization's companies (store-network); Geral edits the first one. */
	async companies(): Promise<Company[]> {
		const body = await platformApi.get<ListEnvelope<Company>>("/v1/companies", {
			query: { limit: 10 },
		});
		return body.data;
	},
	async updateCompany(
		id: string,
		body: ReturnType<typeof companyFormToBody>,
	): Promise<Company> {
		return (
			await platformApi.patch<Envelope<Company>>(`/v1/companies/${id}`, body)
		).data;
	},
	async storeHours(storeId: string): Promise<OpeningHoursDay[] | null> {
		const body = await platformApi.get<
			Envelope<{ openingHours?: OpeningHoursDay[] | null }>
		>(`/v1/stores/${storeId}`);
		return body.data.openingHours ?? null;
	},
	async saveOpeningHours(storeId: string, openingHours: OpeningHoursDay[]) {
		await platformApi.put(`/v1/stores/${storeId}/opening-hours`, {
			openingHours,
		});
	},
	async integrations(): Promise<IntegrationsStatus> {
		return (
			await platformApi.get<Envelope<IntegrationsStatus>>(
				"/v1/integrations/status",
			)
		).data;
	},
	async erpConnection(): Promise<ErpConnection | null> {
		return (
			await platformApi.get<Envelope<ErpConnection | null>>(
				"/v1/promotions/erp/connection",
			)
		).data;
	},
	async saveErpConnection(
		body: ReturnType<typeof sysmoFormToBody>,
	): Promise<ErpConnection> {
		return (
			await platformApi.put<Envelope<ErpConnection>>(
				"/v1/promotions/erp/connection",
				body,
			)
		).data;
	},
	async testErpConnection(
		body: ReturnType<typeof sysmoFormToBody>,
	): Promise<{ message: string }> {
		return (
			await platformApi.post<Envelope<{ message: string }>>(
				"/v1/promotions/erp/connection/test",
				body,
			)
		).data;
	},
	updateName: (name: string) => unwrap(authClient.updateUser({ name })),
	changePassword: (input: {
		currentPassword: string;
		newPassword: string;
		revokeOtherSessions: boolean;
	}) => unwrap(authClient.changePassword(input)),
	async sessions(): Promise<SessionItem[]> {
		return ((await unwrap(authClient.listSessions())) ?? []) as SessionItem[];
	},
	revokeOtherSessions: () => unwrap(authClient.revokeOtherSessions()),
};
