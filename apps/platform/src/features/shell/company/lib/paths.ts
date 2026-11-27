export const CREATE_ORGANIZATION_PATH = "/create-organization" as const;
export const SELECT_ORGANIZATION_PATH = "/select-organization" as const;
export const APP_HOME_PATH = "/dashboard" as const;

export function selectOrganizationPath(callbackUrl: string | null) {
	if (!callbackUrl) return SELECT_ORGANIZATION_PATH;
	const params = new URLSearchParams({ callbackUrl });
	return `${SELECT_ORGANIZATION_PATH}?${params.toString()}`;
}
