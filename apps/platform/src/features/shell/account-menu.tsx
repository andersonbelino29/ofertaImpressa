"use client";

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@offer-hub/ui/components/avatar";
import { Badge } from "@offer-hub/ui/components/badge";
import {
	DropdownMenuItem,
	DropdownMenuSeparator,
} from "@offer-hub/ui/components/dropdown-menu";
import { Cog, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";
import { roleLabels } from "@/config/access";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { generateAvatarFallback } from "@/lib/utils";

const accountItems: {
	key: "profile" | "security" | "settings";
	href: string;
	icon: ComponentType<{ className?: string }>;
}[] = [
	{ key: "profile", href: "/settings?tab=users", icon: UserRound },
	{ key: "security", href: "/settings?tab=security", icon: ShieldCheck },
	{ key: "settings", href: "/settings", icon: Cog },
];

/** "Proprietário" / "Administrador" / "Operador". */
export function roleLabel(role: string | undefined) {
	return role ? (roleLabels[role] ?? role) : "";
}

/** Avatar, name, e-mail and role at the top of the account menu. */
export function AccountMenuHeader({
	user,
	role,
}: {
	user: { name: string; email: string; image?: string | null };
	role?: string;
}) {
	const fallback = generateAvatarFallback(user.name || user.email || "U");
	const label = roleLabel(role);
	return (
		<div className="flex items-center gap-3 px-2 py-2">
			<Avatar className="size-10">
				{user.image ? <AvatarImage src={user.image} alt={user.name} /> : null}
				<AvatarFallback className="bg-primary/10 font-semibold text-primary text-xs">
					{fallback}
				</AvatarFallback>
			</Avatar>
			<div className="min-w-0 flex-1">
				<p className="truncate font-medium text-sm leading-tight">
					{user.name}
				</p>
				<p className="truncate text-muted-foreground text-xs leading-tight">
					{user.email}
				</p>
				{label ? (
					<Badge variant="secondary" className="mt-1.5">
						{label}
					</Badge>
				) : null}
			</div>
		</div>
	);
}

/** Profile, security and settings shortcuts, then "Sair da conta". */
export function AccountMenuItems() {
	const t = useTranslations("Common.shell.account");
	const router = useRouter();
	return (
		<>
			{accountItems.map((item) => (
				<DropdownMenuItem key={item.key} asChild>
					<Link href={item.href as never} className="gap-2.5 px-2 py-2">
						<item.icon className="text-muted-foreground" />
						{t(item.key)}
					</Link>
				</DropdownMenuItem>
			))}
			<DropdownMenuSeparator />
			<DropdownMenuItem
				variant="destructive"
				className="gap-2.5 px-2 py-2"
				onSelect={() => {
					void authClient.signOut({
						fetchOptions: { onSuccess: () => router.push("/login") },
					});
				}}
			>
				<LogOut />
				{t("signOut")}
			</DropdownMenuItem>
		</>
	);
}
