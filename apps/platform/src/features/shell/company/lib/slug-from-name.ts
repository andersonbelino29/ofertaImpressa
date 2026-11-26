export function slugInput(value: string) {
	return value
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9-]+/g, "")
		.replace(/-{2,}/g, "-")
		.replace(/^-/, "")
		.slice(0, 48);
}

export function slugFromName(name: string) {
	return name
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 48);
}

export function isOrganizationSlug(value: string) {
	return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}
