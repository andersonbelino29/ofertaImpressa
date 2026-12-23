import { DomainError } from "@offer-hub/kernel";
import type {
	NewRemoteTemplate,
	RemoteTemplate,
	WhatsappGateway,
} from "../../core/ports";

export const DAPI_DEFAULT_BASE_URL = "https://api.d-api.cloud";
const TIMEOUT_MS = 15_000;

export type DApiGatewayOptions = {
	apiKey: string;
	baseUrl?: string;
	fetch?: typeof fetch;
};

type Envelope = { success?: boolean; data?: unknown; error?: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** D-API does not document the send response: take the id from where it can be. */
export function extractMessageId(body: unknown): string | null {
	if (!isRecord(body)) return null;
	const data = isRecord(body.data) ? body.data : {};
	const key = isRecord(data.key) ? data.key : {};
	for (const candidate of [
		data.messageId,
		data.message_id,
		data.id,
		key.id,
		body.messageId,
		body.message_id,
		body.id,
	])
		if (typeof candidate === "string" && candidate) return candidate;
	return null;
}

const toRemoteTemplate = (item: unknown): RemoteTemplate | null => {
	if (!isRecord(item)) return null;
	const { name, language, status } = item;
	if (typeof name !== "string" || typeof language !== "string") return null;
	return {
		name,
		language,
		status: typeof status === "string" ? status : "PENDING",
	};
};

const unavailable = (message: string) =>
	new DomainError("whatsapp_unavailable", message, { status: 502 });

/** The official WhatsApp API as provided by D-API (SaaS/provider mode). */
export function createDApiGateway(
	options: DApiGatewayOptions,
): WhatsappGateway {
	const baseUrl = (options.baseUrl ?? DAPI_DEFAULT_BASE_URL).replace(
		/\/+$/,
		"",
	);
	const doFetch = options.fetch ?? fetch;

	async function call(
		method: "GET" | "POST" | "DELETE",
		path: string,
		body?: unknown,
	): Promise<Envelope> {
		let response: Response;
		try {
			response = await doFetch(`${baseUrl}${path}`, {
				method,
				headers: {
					Authorization: options.apiKey,
					Accept: "application/json",
					...(body === undefined ? {} : { "Content-Type": "application/json" }),
				},
				body: body === undefined ? undefined : JSON.stringify(body),
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
		} catch {
			throw unavailable("Não foi possível falar com o WhatsApp agora.");
		}
		const parsed = (await response.json().catch(() => ({}))) as Envelope;
		if (!response.ok || parsed.success === false)
			throw unavailable(
				parsed.error ?? `O WhatsApp recusou o pedido (${response.status}).`,
			);
		return parsed;
	}

	const connectionPath = (id: string) =>
		`/api/v1/connections/cloud-api/${encodeURIComponent(id)}/templates`;

	return {
		async sendText({ connectionId, to, text }) {
			const sent = await call("POST", "/api/v1/messages/send/text", {
				sessionId: connectionId,
				to,
				text,
			});
			return { externalId: extractMessageId(sent) };
		},

		async sendTemplate({ connectionId, to, name, language, variables }) {
			const sent = await call("POST", "/api/v1/messages/send/template", {
				sessionId: connectionId,
				to,
				template: { name, language, bodyVariables: variables },
			});
			return { externalId: extractMessageId(sent) };
		},

		async listTemplates(connectionId) {
			const listed = await call("GET", `${connectionPath(connectionId)}/all`);
			return (Array.isArray(listed.data) ? listed.data : []).flatMap((item) => {
				const template = toRemoteTemplate(item);
				return template ? [template] : [];
			});
		},

		async createTemplate(connectionId, template: NewRemoteTemplate) {
			const created = await call("POST", connectionPath(connectionId), {
				name: template.name,
				language: template.language,
				category: template.category,
				bodyText: template.bodyText,
				bodyExample: template.bodyExample,
			});
			const data = isRecord(created.data) ? created.data : {};
			return {
				status: typeof data.status === "string" ? data.status : "PENDING",
			};
		},

		async deleteTemplate(connectionId, name) {
			await call(
				"DELETE",
				`${connectionPath(connectionId)}/${encodeURIComponent(name)}`,
			);
		},

		async disconnect(connectionId) {
			await call(
				"DELETE",
				`/api/v1/sessions/${encodeURIComponent(connectionId)}`,
			);
		},
	};
}
