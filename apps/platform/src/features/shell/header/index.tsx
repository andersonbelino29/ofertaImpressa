"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Separator } from "@offer-hub/ui/components/separator";
import { useSidebar } from "@offer-hub/ui/components/sidebar";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { ShellBreadcrumb } from "@/features/shell/breadcrumb";
import { CommandSearch } from "@/features/shell/header/command-search";
import ThemeSwitch from "@/features/shell/header/theme-switch";
import UserMenu from "@/features/shell/header/user-menu";
import { LogoMark } from "@/features/shell/logo";
import { ThemeCustomizerPanel } from "@/features/shell/theme-customizer";
import { Link } from "@/i18n/navigation";

/** Top bar: menu toggle, breadcrumb, ⌘K search, theme and (phones) the account. */
export function SiteHeader() {
	const t = useTranslations("Common.shell");
	const { toggleSidebar, open, isMobile } = useSidebar();
	const ToggleIcon = isMobile ? Menu : open ? PanelLeftClose : PanelLeftOpen;
	return (
		<header className="sticky top-0 z-40 flex h-(--header-height) shrink-0 items-center border-b bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/60 md:rounded-t-xl">
			<div className="flex w-full min-w-0 items-center gap-1.5 px-2 sm:gap-2 sm:px-4">
				<Button
					onClick={toggleSidebar}
					size="icon-sm"
					variant="ghost"
					aria-label={t("toggleMenu")}
				>
					<ToggleIcon />
				</Button>
				<Link
					href="/dashboard"
					aria-label="OfertaHub"
					className="shrink-0 rounded-md md:hidden"
				>
					<LogoMark className="size-7" />
				</Link>
				<Separator
					orientation="vertical"
					className="mx-1 hidden data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center md:block"
				/>
				<div className="flex min-w-0 flex-1 items-center">
					<ShellBreadcrumb />
				</div>
				<div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
					<CommandSearch />
					<ThemeSwitch />
					<div className="hidden sm:block">
						<ThemeCustomizerPanel />
					</div>
					<div className="ml-1 md:hidden">
						<UserMenu />
					</div>
				</div>
			</div>
		</header>
	);
}
