import { ENV } from "@/env";
import type { OpsOrganization } from "@/model/ops-org";

const base = () => ENV.NEXT_PUBLIC_SERVER_URL.replace(/\/$/, "");

export type OpsLoginResult = {
	token: string;
	email: string;
	expiresAt: string;
};

type DataEnvelope<T> = { data: T };

async function parseJson<T>(res: Response): Promise<T> {
	const text = await res.text();
	if (!text) throw new Error("Resposta vazia do servidor.");
	try {
		return JSON.parse(text) as T;
	} catch {
		throw new Error("Resposta inválida do servidor.");
	}
}

export function opsProblemMessage(body: unknown, fallback: string): string {
	if (body && typeof body === "object" && "title" in body) {
		const title = (body as { title?: string }).title;
		if (title) return title;
	}
	if (body && typeof body === "object" && "code" in body) {
		const code = (body as { code?: string }).code;
		if (code) return code;
	}
	return fallback;
}

export async function opsLogin(
	email: string,
	password: string,
): Promise<OpsLoginResult> {
	const res = await fetch(`${base()}/v1/ops/login`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ email, password }),
	});
	const body = await parseJson<unknown>(res);
	if (!res.ok) {
		throw new Error(
			opsProblemMessage(
				body,
				"Não foi possível entrar. Verifique e-mail e senha.",
			),
		);
	}
	return (body as DataEnvelope<OpsLoginResult>).data;
}

export async function listOpsOrganizations(
	token: string,
): Promise<OpsOrganization[]> {
	const res = await fetch(`${base()}/v1/ops/organizations`, {
		headers: { authorization: `Bearer ${token}` },
	});
	const body = await parseJson<unknown>(res);
	if (!res.ok) {
		throw new Error(
			opsProblemMessage(body, "Não foi possível carregar as organizações."),
		);
	}
	return (body as DataEnvelope<OpsOrganization[]>).data;
}

export async function extendOpsTrial(
	token: string,
	organizationId: string,
	days: number,
): Promise<OpsOrganization> {
	const res = await fetch(
		`${base()}/v1/ops/organizations/${organizationId}/extend-trial`,
		{
			method: "POST",
			headers: {
				authorization: `Bearer ${token}`,
				"content-type": "application/json",
			},
			body: JSON.stringify({ days }),
		},
	);
	const body = await parseJson<unknown>(res);
	if (!res.ok) {
		throw new Error(
			opsProblemMessage(body, "Não foi possível estender o teste."),
		);
	}
	return (body as DataEnvelope<OpsOrganization>).data;
}

export async function patchOpsSubscription(
	token: string,
	organizationId: string,
	patch: { plan: "monthly"; status: "active" },
): Promise<OpsOrganization> {
	const res = await fetch(
		`${base()}/v1/ops/organizations/${organizationId}/subscription`,
		{
			method: "PATCH",
			headers: {
				authorization: `Bearer ${token}`,
				"content-type": "application/json",
			},
			body: JSON.stringify(patch),
		},
	);
	const body = await parseJson<unknown>(res);
	if (!res.ok) {
		throw new Error(
			opsProblemMessage(body, "Não foi possível atualizar o plano."),
		);
	}
	return (body as DataEnvelope<OpsOrganization>).data;
}
