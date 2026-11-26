import type { Metadata } from "next";
export function generateMeta({
	title,
	description,
	canonical,
}: {
	title: string;
	additionalTitle?: boolean;
	description: string;
	canonical: string;
}): Metadata {
	return {
		title,
		description,
		alternates: {
			canonical: `/dashboard${canonical}`,
		},
	};
}
