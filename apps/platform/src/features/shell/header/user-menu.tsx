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
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { useTranslations } from "next-intl";
import { usePermissions } from "@/features/shell/access/use-permissions";
import {
	AccountMenuHeader,
	AccountMenuItems,
} from "@/features/shell/account-menu";
import { authClient } from "@/lib/auth-client";
import { generateAvatarFallback } from "@/lib/utils";

/** Avatar in the header (phones: the sidebar is a sheet there). */
export default function UserMenu() {
	const t = useTranslations("Common.shell.account");
	const { me } = usePermissions();
	const { data: session, isPending } = authClient.useSession();
	if (isPending) {
		return <Skeleton className="size-8 rounded-full" />;
	}
	if (!session?.user) return null;
	const user = session.user;
	const fallback = generateAvatarFallback(user.name || user.email || "U");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={t("open")}
				className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				<Avatar className="size-8">
					{user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
					<AvatarFallback className="bg-primary/10 font-semibold text-primary text-xs">
						{fallback}
					</AvatarFallback>
				</Avatar>
			</DropdownMenuTrigger>
			<DropdownMenuContent className="w-64 rounded-xl p-1.5" align="end">
				<DropdownMenuLabel className="p-0 font-normal">
					<AccountMenuHeader user={user} role={me?.role} />
				</DropdownMenuLabel>
				<DropdownMenuSeparator />
				<AccountMenuItems />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
