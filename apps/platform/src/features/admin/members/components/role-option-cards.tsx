"use client";

import {
	RadioGroup,
	RadioGroupItem,
} from "@offer-hub/ui/components/radio-group";
import { cn } from "@offer-hub/ui/lib/utils";
import { ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import {
	INVITABLE_ROLES,
	type InvitableRole,
	roleLabel,
} from "../model/members";

const ICONS = { admin: ShieldCheck, member: UserRound } as const;

/** Administrador / Operador, each with what it can do. */
export function RoleOptionCards({
	value,
	onChange,
}: {
	value: InvitableRole;
	onChange: (role: InvitableRole) => void;
}) {
	const t = useTranslations("Members.roles");
	return (
		<RadioGroup
			value={value}
			onValueChange={(next) => onChange(next as InvitableRole)}
			className="grid gap-2 sm:grid-cols-2"
		>
			{INVITABLE_ROLES.map((role) => {
				const Icon = ICONS[role];
				const id = `invite-role-${role}`;
				return (
					<label
						key={role}
						htmlFor={id}
						className={cn(
							"flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50",
							value === role && "bg-primary/5 ring-2 ring-primary",
						)}
					>
						<RadioGroupItem id={id} value={role} className="mt-0.5" />
						<span className="grid gap-1">
							<span className="flex items-center gap-1.5 font-medium text-sm">
								<Icon className="size-4 text-primary" />
								{roleLabel(role)}
							</span>
							<span className="text-muted-foreground text-xs leading-snug">
								{t(`${role}Description`)}
							</span>
						</span>
					</label>
				);
			})}
		</RadioGroup>
	);
}
