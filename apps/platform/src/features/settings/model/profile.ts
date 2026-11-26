import { z } from "zod";
import { passwordSchema } from "@/features/auth/model/sign-up";

type Translate = (key: string) => string;

/** "Nome de exibição": up to 80 characters ("Informe seu nome."). */
export function profileSchema(t: Translate) {
	return z.object({
		name: z.string().trim().min(1, t("nameRequired")).max(80, t("nameMax")),
	});
}

export type ProfileValues = { name: string };

/** Session from Better Auth `listSessions`. */
export type SessionItem = {
	id: string;
	token: string;
	userAgent?: string | null;
	ipAddress?: string | null;
	createdAt: string | Date;
	updatedAt?: string | Date;
};

/** "Chrome · Windows" from a user agent (good enough to recognize a device). */
export function describeUserAgent(userAgent: string | null | undefined) {
	if (!userAgent) return null;
	const browser = /Edg\//.test(userAgent)
		? "Edge"
		: /OPR\//.test(userAgent)
			? "Opera"
			: /Chrome\//.test(userAgent)
				? "Chrome"
				: /Firefox\//.test(userAgent)
					? "Firefox"
					: /Safari\//.test(userAgent)
						? "Safari"
						: null;
	const system = /Android/.test(userAgent)
		? "Android"
		: /iPhone|iPad|iOS/.test(userAgent)
			? "iOS"
			: /Windows/.test(userAgent)
				? "Windows"
				: /Mac OS X|Macintosh/.test(userAgent)
					? "macOS"
					: /Linux/.test(userAgent)
						? "Linux"
						: null;
	return [browser, system].filter(Boolean).join(" · ") || null;
}

export function formatDateTime(value: string | Date) {
	return new Intl.DateTimeFormat("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "America/Sao_Paulo",
	}).format(new Date(value));
}

export type ChangePasswordValues = {
	currentPassword: string;
	password: string;
	confirmPassword: string;
	revokeOtherSessions: boolean;
};

/** Current password + the same rules as the sign-up (`Auth.validation` keys). */
export function changePasswordSchema(
	t: (key: string, values?: Record<string, string | number>) => string,
) {
	return z
		.object({
			currentPassword: z.string().min(1, t("passwordRequired")),
			password: passwordSchema(t),
			confirmPassword: z.string().min(1, t("confirmRequired")),
			revokeOtherSessions: z.boolean(),
		})
		.refine((data) => data.password === data.confirmPassword, {
			message: t("confirmMismatch"),
			path: ["confirmPassword"],
		});
}
