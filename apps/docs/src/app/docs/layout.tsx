import { DocsLayout } from "fumadocs-ui/layouts/notebook";

import { baseOptions } from "@/lib/layout.shared";
import { source } from "@/lib/source";

export default function Layout({ children }: LayoutProps<"/docs">) {
	const options = baseOptions();

	return (
		<DocsLayout
			tree={source.getPageTree()}
			{...options}
			nav={{ ...options.nav, mode: "top" }}
			tabMode="navbar"
			tabs={[
				{
					title: "Comece aqui",
					url: "/docs",
					urls: new Set(["/docs"]),
				},
				{
					title: "Primeiros passos",
					url: "/docs/getting-started/authentication",
					urls: new Set([
						"/docs/getting-started/authentication",
						"/docs/getting-started/api-keys",
						"/docs/getting-started/conventions",
					]),
				},
				{
					title: "Lojas",
					url: "/docs/stores/companies",
					urls: new Set([
						"/docs/stores/companies",
						"/docs/stores/stores",
						"/docs/stores/lookups",
						"/docs/stores/files",
					]),
				},
				{
					title: "Totens",
					url: "/docs/kiosks/kiosks",
					urls: new Set([
						"/docs/kiosks/kiosks",
						"/docs/kiosks/layouts",
						"/docs/kiosks/station",
						"/docs/kiosks/simulation",
					]),
				},
				{
					title: "Promoções",
					url: "/docs/promotions/promotions",
					urls: new Set([
						"/docs/promotions/promotions",
						"/docs/promotions/imports",
					]),
				},
				{
					title: "Clientes",
					url: "/docs/customers/contacts",
					urls: new Set([
						"/docs/customers/contacts",
						"/docs/customers/lists",
						"/docs/customers/campaigns",
						"/docs/customers/messages",
					]),
				},
				{
					title: "Indicadores e conta",
					url: "/docs/analytics/dashboard",
					urls: new Set([
						"/docs/analytics/dashboard",
						"/docs/analytics/store-flow",
						"/docs/analytics/account",
					]),
				},
			]}
		>
			{children}
		</DocsLayout>
	);
}
