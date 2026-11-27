"use client";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@offer-hub/ui/components/sidebar";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronsUpDown, Plus, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CreateOrganizationForm } from "@/features/shell/company/forms/create-organization-form";
import { authClient } from "@/lib/auth-client";

type OrganizationItem = {
	id: string;
	name: string;
	slug: string;
};

/** The market (organization) the user is working on, with the switch between them. */
export function OrganizationSwitcher() {
	const t = useTranslations("Organization.switcher");
	const create = useTranslations("Organization.create");
	const { isMobile } = useSidebar();
	const queryClient = useQueryClient();
	const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
	const [activeId, setActiveId] = useState<string | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [createOpen, setCreateOpen] = useState(false);

	const load = useCallback(async () => {
		const [listed, session] = await Promise.all([
			authClient.organization.list(),
			authClient.getSession(),
		]);
		const nextOrganizations = listed.data ?? [];
		let nextActiveId = session.data?.session.activeOrganizationId ?? null;
		const first = nextOrganizations[0];
		// Session may have no active org while the list is non-empty — activate one
		// instead of painting the first row as selected (that blocked a manual fix).
		if (!nextActiveId && first) {
			const result = await authClient.organization.setActive({
				organizationId: first.id,
			});
			if (result.error) {
				toast.error(result.error.message || t("switchError"));
			} else {
				nextActiveId = first.id;
			}
		}
		setOrganizations(nextOrganizations);
		setActiveId(nextActiveId);
		setLoaded(true);
	}, [t]);

	useEffect(() => {
		void load();
	}, [load]);

	const active = organizations.find(
		(organization) => organization.id === activeId,
	);

	async function selectOrganization(organizationId: string) {
		if (organizationId === activeId) return;
		const result = await authClient.organization.setActive({ organizationId });
		if (result.error) {
			toast.error(result.error.message || t("switchError"));
			return;
		}
		setActiveId(organizationId);
		// every screen reads the active organization: refetch everything
		await queryClient.invalidateQueries();
	}

	if (!loaded) {
		return <Skeleton className="h-12 w-full rounded-lg" />;
	}

	return (
		<>
			<SidebarMenu>
				<SidebarMenuItem>
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<SidebarMenuButton
								size="lg"
								tooltip={active?.name ?? t("label")}
								aria-label={t("open")}
								className="ring-1 ring-sidebar-border data-[state=open]:bg-sidebar-accent"
							>
								<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
									<Store className="size-4" />
								</span>
								<span className="grid min-w-0 flex-1 text-left leading-tight">
									<span className="text-[11px] text-muted-foreground uppercase tracking-wider">
										{t("label")}
									</span>
									<span className="truncate font-medium text-sm">
										{active?.name ?? t("empty")}
									</span>
								</span>
								<ChevronsUpDown className="ml-auto size-4 text-muted-foreground" />
							</SidebarMenuButton>
						</DropdownMenuTrigger>
						<DropdownMenuContent
							className="w-(--radix-dropdown-menu-trigger-width) min-w-60 rounded-xl"
							align="start"
							side={isMobile ? "bottom" : "right"}
							sideOffset={6}
						>
							<DropdownMenuLabel className="text-muted-foreground text-xs">
								{t("list")}
							</DropdownMenuLabel>
							{organizations.map((organization) => (
								<DropdownMenuItem
									key={organization.id}
									onSelect={() => void selectOrganization(organization.id)}
									className="gap-2.5 py-2"
								>
									<span className="flex size-7 shrink-0 items-center justify-center rounded-md border bg-background">
										<Store className="size-3.5 text-muted-foreground" />
									</span>
									<span className="min-w-0 flex-1 truncate font-medium">
										{organization.name}
									</span>
									{organization.id === active?.id ? (
										<Check className="size-4 text-primary" />
									) : null}
								</DropdownMenuItem>
							))}
							<DropdownMenuSeparator />
							<DropdownMenuItem
								onSelect={() => {
									// let the menu close (and return focus) before the dialog opens
									window.setTimeout(() => setCreateOpen(true), 0);
								}}
								className="gap-2.5 py-2"
							>
								<span className="flex size-7 items-center justify-center rounded-md border border-dashed">
									<Plus className="size-3.5" />
								</span>
								{t("create")}
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</SidebarMenuItem>
			</SidebarMenu>
			<Dialog open={createOpen} onOpenChange={setCreateOpen}>
				<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
					<DialogHeader>
						<DialogTitle>{create("title")}</DialogTitle>
						<DialogDescription>{create("description")}</DialogDescription>
					</DialogHeader>
					{createOpen ? (
						<CreateOrganizationForm
							onCreated={() => {
								setCreateOpen(false);
								void load();
								void queryClient.invalidateQueries();
							}}
						/>
					) : null}
				</DialogContent>
			</Dialog>
		</>
	);
}
