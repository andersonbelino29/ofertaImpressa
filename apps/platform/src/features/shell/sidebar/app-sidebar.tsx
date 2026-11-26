"use client";

import { ScrollArea } from "@offer-hub/ui/components/scroll-area";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	useSidebar,
} from "@offer-hub/ui/components/sidebar";
import { useIsTablet } from "@offer-hub/ui/hooks/use-mobile";
import * as React from "react";
import { useEffect } from "react";
import { useThemeConfig } from "@/features/shell/active-theme";
import { OrganizationSwitcher } from "@/features/shell/company/components/organization-switcher";
import type {
	SidebarCollapsible,
	SidebarVariant,
} from "@/features/shell/lib/themes";
import { Logo } from "@/features/shell/logo";
import { NavMain } from "@/features/shell/sidebar/nav-main";
import { NavUser } from "@/features/shell/sidebar/nav-user";
import { Link, usePathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

/** OfertaHub menu: logo, market switcher, sections of `navigation` and the account. */
export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
	const pathname = usePathname();
	const { open, setOpen, setOpenMobile, isMobile } = useSidebar();
	const session = authClient.useSession();
	const userId = session.data?.user.id ?? "anon";
	const restoredFor = React.useRef<string | null>(null);
	const { theme } = useThemeConfig();
	const isTablet = useIsTablet();
	useEffect(() => {
		if (isMobile && pathname) setOpenMobile(false);
	}, [pathname, isMobile, setOpenMobile]);
	const prevIsTablet = React.useRef(isTablet);
	useEffect(() => {
		if (prevIsTablet.current !== isTablet) {
			prevIsTablet.current = isTablet;
			setOpen(!isTablet);
		}
	}, [isTablet, setOpen]);
	useEffect(() => {
		if (restoredFor.current === userId) return;
		restoredFor.current = userId;
		const saved = localStorage.getItem(`ofertahub:sidebar:${userId}`);
		if (saved === "closed") setOpen(false);
		if (saved === "open") setOpen(true);
	}, [setOpen, userId]);
	useEffect(() => {
		if (restoredFor.current !== userId) return;
		localStorage.setItem(
			`ofertahub:sidebar:${userId}`,
			open ? "open" : "closed",
		);
	}, [open, userId]);
	return (
		<Sidebar
			collapsible={theme.sidebarCollapsible as SidebarCollapsible}
			variant={theme.sidebarVariant as SidebarVariant}
			{...props}
		>
			<SidebarHeader className="gap-3">
				<Link
					href="/dashboard"
					aria-label="OfertaHub"
					className="flex h-10 items-center rounded-md px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
				>
					<Logo alt="" className="group-data-[collapsible=icon]:hidden" />
					<Logo
						crop="mark"
						alt=""
						className="hidden group-data-[collapsible=icon]:inline-flex"
					/>
				</Link>
				<OrganizationSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<ScrollArea className="**:data-[slot=scroll-area-viewport]:scroll-fade h-full">
					<NavMain />
				</ScrollArea>
			</SidebarContent>
			<SidebarFooter>
				<NavUser />
			</SidebarFooter>
		</Sidebar>
	);
}
