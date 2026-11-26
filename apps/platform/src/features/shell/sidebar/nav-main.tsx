"use client";

import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@offer-hub/ui/components/collapsible";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import {
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	useSidebar,
} from "@offer-hub/ui/components/sidebar";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import {
	isBadgeVisible,
	isNavActive,
	type NavItem,
	navigation,
	visibleNavigation,
} from "@/config/navigation";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { Link, usePathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

function storageKey(userId: string) {
	return `ofertahub:nav-open:${userId}`;
}

function NavBadge({ item }: { item: NavItem }) {
	if (!isBadgeVisible(item.badge)) return null;
	return (
		<SidebarMenuBadge className="bg-primary/15 text-primary">
			{item.badge?.label}
		</SidebarMenuBadge>
	);
}

export function NavMain() {
	const pathname = usePathname();
	const { isMobile, state } = useSidebar();
	const collapsed = state === "collapsed" && !isMobile;
	const { can } = usePermissions();
	const sections = visibleNavigation(navigation, can);
	const session = authClient.useSession();
	const userId = session.data?.user.id ?? "anon";
	const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

	useEffect(() => {
		const raw = localStorage.getItem(storageKey(userId));
		if (!raw) return;
		try {
			setOpenGroups(JSON.parse(raw) as Record<string, boolean>);
		} catch {
			localStorage.removeItem(storageKey(userId));
		}
	}, [userId]);

	function setGroupOpen(key: string, open: boolean) {
		setOpenGroups((current) => {
			const next = { ...current, [key]: open };
			localStorage.setItem(storageKey(userId), JSON.stringify(next));
			return next;
		});
	}

	return (
		<>
			{sections.map((section) => (
				<SidebarGroup key={section.title}>
					<SidebarGroupLabel className="font-semibold text-[10px] text-muted-foreground/80 uppercase tracking-[0.16em]">
						{section.title}
					</SidebarGroupLabel>
					<SidebarGroupContent className="flex flex-col gap-2">
						<SidebarMenu>
							{section.items.map((item) => {
								const key = `${section.title}/${item.title}`;
								if (item.children?.length) {
									const childActive = item.children.some(
										(child) => child.href && isNavActive(child.href, pathname),
									);
									const open = openGroups[key] ?? childActive;
									if (collapsed) {
										return (
											<SidebarMenuItem key={key}>
												<DropdownMenu>
													<DropdownMenuTrigger asChild>
														<SidebarMenuButton tooltip={item.title}>
															{item.icon ? <item.icon /> : null}
															<span>{item.title}</span>
															<ChevronRight className="ml-auto" />
														</SidebarMenuButton>
													</DropdownMenuTrigger>
													<DropdownMenuContent
														side="right"
														align="start"
														className="w-64"
													>
														<DropdownMenuLabel>{item.title}</DropdownMenuLabel>
														{item.children.map((child) =>
															child.href ? (
																<DropdownMenuItem key={child.href} asChild>
																	<Link href={child.href as never}>
																		{child.title}
																	</Link>
																</DropdownMenuItem>
															) : null,
														)}
													</DropdownMenuContent>
												</DropdownMenu>
											</SidebarMenuItem>
										);
									}
									return (
										<Collapsible
											key={key}
											asChild
											open={open || childActive}
											onOpenChange={(next) => setGroupOpen(key, next)}
											className="group/collapsible"
										>
											<SidebarMenuItem>
												<CollapsibleTrigger asChild>
													<SidebarMenuButton tooltip={item.title}>
														{item.icon ? <item.icon /> : null}
														<span>{item.title}</span>
														<NavBadge item={item} />
														<ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
													</SidebarMenuButton>
												</CollapsibleTrigger>
												<CollapsibleContent>
													<SidebarMenuSub>
														{item.children.map((child) =>
															child.href ? (
																<SidebarMenuSubItem key={child.href}>
																	<SidebarMenuSubButton
																		isActive={isNavActive(child.href, pathname)}
																		asChild
																		className="data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary"
																	>
																		<Link href={child.href as never}>
																			<span className="truncate">
																				{child.title}
																			</span>
																			{isBadgeVisible(child.badge) ? (
																				<span className="ml-auto inline-flex h-5 shrink-0 items-center rounded-md bg-primary/15 px-1.5 font-medium text-primary text-xs">
																					{child.badge?.label}
																				</span>
																			) : null}
																		</Link>
																	</SidebarMenuSubButton>
																</SidebarMenuSubItem>
															) : null,
														)}
													</SidebarMenuSub>
												</CollapsibleContent>
											</SidebarMenuItem>
										</Collapsible>
									);
								}
								if (!item.href) return null;
								return (
									<SidebarMenuItem key={item.href}>
										<SidebarMenuButton
											tooltip={item.title}
											isActive={isNavActive(item.href, pathname)}
											asChild
											className="data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary"
										>
											<Link href={item.href as never}>
												{item.icon ? <item.icon /> : null}
												<span>{item.title}</span>
											</Link>
										</SidebarMenuButton>
										<NavBadge item={item} />
									</SidebarMenuItem>
								);
							})}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			))}
		</>
	);
}
