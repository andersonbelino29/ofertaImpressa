"use client";

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@offer-hub/ui/components/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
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
import { ChevronsUpDown } from "lucide-react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import {
	AccountMenuHeader,
	AccountMenuItems,
	roleLabel,
} from "@/features/shell/account-menu";
import { authClient } from "@/lib/auth-client";
import { generateAvatarFallback } from "@/lib/utils";

/** Sidebar footer: who is signed in, the role and the account menu. */
export function NavUser() {
	const { isMobile } = useSidebar();
	const { me } = usePermissions();
	const { data: session, isPending } = authClient.useSession();
	if (isPending) {
		return <Skeleton className="h-12 w-full rounded-lg" />;
	}
	if (!session?.user) return null;
	const user = session.user;
	const fallback = generateAvatarFallback(user.name || user.email || "U");
	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<SidebarMenuButton
							size="lg"
							tooltip={user.name}
							className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
						>
							<Avatar className="size-8 rounded-full">
								{user.image ? (
									<AvatarImage src={user.image} alt={user.name} />
								) : null}
								<AvatarFallback className="bg-primary/10 font-semibold text-primary text-xs">
									{fallback}
								</AvatarFallback>
							</Avatar>
							<div className="grid flex-1 text-left text-sm leading-tight">
								<span className="truncate font-medium">{user.name}</span>
								<span className="truncate text-muted-foreground text-xs">
									{roleLabel(me?.role) || user.email}
								</span>
							</div>
							<ChevronsUpDown className="ml-auto size-4" />
						</SidebarMenuButton>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-xl p-1.5"
						side={isMobile ? "bottom" : "right"}
						align="end"
						sideOffset={8}
					>
						<DropdownMenuLabel className="p-0 font-normal">
							<AccountMenuHeader user={user} role={me?.role} />
						</DropdownMenuLabel>
						<DropdownMenuSeparator />
						<AccountMenuItems />
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
