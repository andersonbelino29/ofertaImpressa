import {
	Building2,
	Cog,
	KeyRound,
	LayoutDashboard,
	type LucideIcon,
	MonitorSmartphone,
	Store,
	Tag,
	Users,
	UsersRound,
} from "lucide-react";
import type { Permission } from "@/config/access";
import { isDev } from "@/config/env";

export type NavBadge = {
	label: string;
	until?: string;
};

export type NavItem = {
	title: string;
	href?: string;
	icon?: LucideIcon;
	badge?: NavBadge;
	permission?: Permission;
	devOnly?: boolean;
	children?: NavItem[];
};

export type NavSection = {
	title: string;
	items: NavItem[];
};

/**
 * OfertaHub menu: single source for the sidebar, the breadcrumb and ⌘K.
 * Order follows the MVP (Dashboard, Promoções, Totens, Clientes, Lojas,
 * Configurações), with team access under Administração.
 */
export const navigation: NavSection[] = [
	{
		title: "Menu principal",
		items: [
			{
				title: "Dashboard",
				href: "/dashboard",
				icon: LayoutDashboard,
				permission: "report:read",
			},
			{
				title: "Promoções",
				href: "/promotions",
				icon: Tag,
				permission: "promotion:read",
			},
			{
				title: "Totens",
				href: "/kiosks",
				icon: MonitorSmartphone,
				permission: "kiosk:read",
			},
			{
				title: "Clientes",
				icon: Users,
				children: [
					{
						title: "Contatos",
						href: "/contacts",
						permission: "contact:read",
					},
					{
						title: "Listas",
						href: "/contact-lists",
						permission: "contact:read",
					},
					{
						title: "Campanhas",
						href: "/message-campaigns",
						permission: "messaging:read",
					},
				],
			},
			{
				title: "Lojas",
				icon: Store,
				children: [
					{ title: "Lojas", href: "/stores", permission: "store:read" },
					{
						title: "Empresas",
						href: "/companies",
						permission: "company:read",
					},
				],
			},
		],
	},
	{
		title: "Administração",
		items: [
			{
				title: "Usuários",
				href: "/admin/members",
				icon: UsersRound,
				permission: "member:read",
			},
			{
				title: "Chaves de API",
				href: "/admin/api-keys",
				icon: KeyRound,
				permission: "apiKey:read",
			},
			{
				title: "Configurações",
				href: "/settings",
				icon: Cog,
				permission: "store:read",
			},
		],
	},
];

export type NavAction = {
	title: string;
	href: string;
	permission?: Permission;
};

export const navigationActions: NavAction[] = [
	{
		title: "Nova promoção",
		href: "/promotions/new",
		permission: "promotion:create",
	},
	{
		title: "Importar planilha de ofertas",
		href: "/promotions/import",
		permission: "promotion:create",
	},
	{ title: "Cadastrar loja", href: "/stores/new", permission: "store:create" },
	{ title: "Cadastrar Totem", href: "/kiosks/new", permission: "kiosk:create" },
	{
		title: "Buscar contato por nome ou WhatsApp",
		href: "/contacts",
		permission: "contact:read",
	},
	{
		title: "Nova campanha de mensagens",
		href: "/message-campaigns/new",
		permission: "messaging:send",
	},
	{
		title: "Simular Totem",
		href: "/kiosks/simulate",
		permission: "kiosk:read",
	},
];

/** Used by icons that need a building next to the store (Empresas). */
export const COMPANY_ICON = Building2;

export function isBadgeVisible(badge: NavBadge | undefined, now = new Date()) {
	if (!badge) return false;
	if (!badge.until) return true;
	const end = new Date(`${badge.until}T23:59:59`);
	return now.getTime() <= end.getTime();
}

function allowed(item: NavItem, can: (permission: Permission) => boolean) {
	if (item.devOnly && !isDev) return false;
	if (item.permission && !can(item.permission)) return false;
	return true;
}

function filterItem(
	item: NavItem,
	can: (permission: Permission) => boolean,
): NavItem | null {
	if (!allowed(item, can)) return null;
	if (!item.children) return item;
	const children = item.children.flatMap((child) => {
		const next = filterItem(child, can);
		return next ? [next] : [];
	});
	if (children.length === 0) return null;
	return { ...item, children };
}

export function visibleNavigation(
	sections: NavSection[],
	can: (permission: Permission) => boolean,
) {
	return sections.flatMap((section) => {
		const items = section.items.flatMap((item) => {
			const next = filterItem(item, can);
			return next ? [next] : [];
		});
		if (items.length === 0) return [];
		return [{ ...section, items }];
	});
}

export function isNavActive(href: string, pathname: string) {
	return pathname === href || pathname.startsWith(`${href}/`);
}

export type NavCrumb = { title: string; href?: string };

export function findNavTrail(
	pathname: string,
	sections = navigation,
): NavCrumb[] {
	let best: NavCrumb[] = [];
	const walk = (items: NavItem[], parents: NavCrumb[]) => {
		for (const item of items) {
			const crumb: NavCrumb = { title: item.title, href: item.href };
			const next = [...parents, crumb];
			if (
				item.href &&
				isNavActive(item.href, pathname) &&
				next.length >= best.length
			) {
				best = next;
			}
			if (item.children) walk(item.children, next);
		}
	};
	for (const section of sections)
		walk(section.items, [{ title: section.title }]);
	return best;
}

export type GoToEntry = {
	id: string;
	title: string;
	href: string;
	section: string;
	icon?: LucideIcon;
};

export function navigationGoTo(sections: NavSection[]): GoToEntry[] {
	const entries: GoToEntry[] = [];
	const walk = (items: NavItem[], section: string, parent?: string) => {
		for (const item of items) {
			const label = parent ? `${parent} · ${item.title}` : item.title;
			if (item.href) {
				entries.push({
					id: item.href,
					title: label,
					href: item.href,
					section,
					icon: item.icon,
				});
			}
			if (item.children) walk(item.children, section, item.title);
		}
	};
	for (const section of sections) walk(section.items, section.title);
	return entries;
}
