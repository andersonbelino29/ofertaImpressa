import { ERP_MESSAGES, erpConnectionSaveSchema } from "@offer-hub/promotions";
import { ApiError } from "@/lib/api/api-error";

/** `GET /v1/promotions/erp/connection` (null while not configured). */
export type ErpConnection = {
	provider: "sysmo";
	baseUrl: string;
	username: string;
	partnerKey: string;
	enabled: boolean;
	hasPassword: boolean;
	storeCodes: { storeId: string; code: string }[];
	updatedAt: string;
};

export type SysmoFormValues = {
	baseUrl: string;
	username: string;
	/** Empty keeps the saved password. */
	password: string;
	partnerKey: string;
	enabled: boolean;
	/** Sysmo company code per store id. */
	codes: Record<string, string>;
};

export type SysmoFormErrors = Record<string, string>;

export const DEFAULT_PARTNER_KEY = "sysmo";

export function sysmoFormFrom(
	connection: ErpConnection | null | undefined,
): SysmoFormValues {
	return {
		baseUrl: connection?.baseUrl ?? "",
		username: connection?.username ?? "",
		password: "",
		partnerKey: connection?.partnerKey ?? DEFAULT_PARTNER_KEY,
		enabled: connection?.enabled ?? true,
		codes: Object.fromEntries(
			(connection?.storeCodes ?? []).map((s) => [s.storeId, s.code]),
		),
	};
}

/** Body of `PUT …/erp/connection` and `POST …/test`; stores without code are left out. */
export function sysmoFormToBody(values: SysmoFormValues) {
	return {
		baseUrl: values.baseUrl.trim(),
		username: values.username.trim(),
		password: values.password,
		partnerKey: values.partnerKey.trim(),
		enabled: values.enabled,
		storeCodes: Object.entries(values.codes)
			.map(([storeId, code]) => ({ storeId, code: code.trim() }))
			.filter((s) => s.code !== ""),
	};
}

/** Server path → form field: `storeCodes.0.code` → `codes.<storeId>`. */
function fieldOf(path: string, body: ReturnType<typeof sysmoFormToBody>) {
	const match = /^storeCodes\.(\d+)\./.exec(path);
	if (!match) return path;
	const storeId = body.storeCodes[Number(match[1])]?.storeId;
	return storeId ? `codes.${storeId}` : "codes";
}

/** Same rules as the server; the password is required only the first time. */
export function validateSysmoForm(
	values: SysmoFormValues,
	hasPassword: boolean,
): SysmoFormErrors {
	const body = sysmoFormToBody(values);
	const errors: SysmoFormErrors = {};
	const result = erpConnectionSaveSchema.safeParse(body);
	if (!result.success)
		for (const issue of result.error.issues)
			errors[fieldOf(issue.path.map(String).join("."), body)] ??= issue.message;
	if (!hasPassword && !values.password)
		errors.password = ERP_MESSAGES.passwordRequired;
	return errors;
}

/** Field errors of a failed save, keyed like the form. */
export function sysmoServerErrors(
	error: unknown,
	values: SysmoFormValues,
): SysmoFormErrors {
	if (!(error instanceof ApiError)) return {};
	const body = sysmoFormToBody(values);
	const errors: SysmoFormErrors = {};
	for (const fieldError of error.errors)
		errors[fieldOf(fieldError.path, body)] ??= fieldError.message;
	return errors;
}

export type SysmoPill = "loading" | "pending" | "disabled" | "connected";

export function sysmoPill(
	connection: ErpConnection | null | undefined,
	isLoading: boolean,
): SysmoPill {
	if (isLoading) return "loading";
	if (!connection) return "pending";
	return connection.enabled ? "connected" : "disabled";
}
