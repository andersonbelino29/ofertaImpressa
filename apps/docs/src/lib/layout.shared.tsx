import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";

import { DocsLogo } from "@/components/docs-logo";

const sectionLinks = [
	{ text: "Comece aqui", url: "/docs", active: "url" as const },
	{
		text: "Primeiros passos",
		url: "/docs/getting-started/authentication",
		active: "nested-url" as const,
	},
	{
		text: "Lojas",
		url: "/docs/stores/companies",
		active: "nested-url" as const,
	},
	{ text: "Totens", url: "/docs/kiosks/kiosks", active: "nested-url" as const },
	{
		text: "Promoções",
		url: "/docs/promotions/promotions",
		active: "nested-url" as const,
	},
	{
		text: "Clientes",
		url: "/docs/customers/contacts",
		active: "nested-url" as const,
	},
	{
		text: "Indicadores",
		url: "/docs/analytics/dashboard",
		active: "nested-url" as const,
	},
];

export function baseOptions(): BaseLayoutProps {
	return {
		nav: {
			title: <DocsLogo />,
		},
	};
}

export function homeOptions(): BaseLayoutProps {
	return {
		...baseOptions(),
		links: sectionLinks,
	};
}
