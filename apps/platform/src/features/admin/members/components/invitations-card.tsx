"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { authActionCode } from "@/features/admin/lib/auth-action";
import { useCancelInvitation, useInvitations } from "../api/hooks";
import {
	formatDate,
	memberErrorKey,
	pendingInvitations,
	roleLabel,
} from "../model/members";

/** Pending invitations; hidden when there are none. */
export function InvitationsCard({ canCancel }: { canCancel: boolean }) {
	const t = useTranslations("Members.invitations");
	const errors = useTranslations("Members.errors");
	const invitations = useInvitations();
	const cancel = useCancelInvitation();
	const pending = pendingInvitations(invitations.data ?? []);

	if (pending.length === 0) return null;

	async function cancelInvitation(id: string, email: string) {
		try {
			await cancel.mutateAsync(id);
			toast.success(t("canceled", { email }));
		} catch (error) {
			toast.error(errors(memberErrorKey(authActionCode(error))));
		}
	}

	return (
		<section className="rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
			<div className="border-b p-4 sm:p-5">
				<h2 className="font-heading font-semibold text-lg">{t("title")}</h2>
				<p className="text-muted-foreground text-sm">{t("description")}</p>
			</div>
			<ul className="divide-y">
				{pending.map((invitation) => (
					<li
						key={invitation.id}
						className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5"
					>
						<span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
							<MailIcon className="size-4" />
						</span>
						<div className="min-w-0 flex-1">
							<p className="truncate font-medium text-sm">{invitation.email}</p>
							<p className="text-muted-foreground text-xs">
								{t("expires", { date: formatDate(invitation.expiresAt) })}
							</p>
						</div>
						<Badge variant="outline">{roleLabel(invitation.role)}</Badge>
						{canCancel ? (
							<Button
								variant="ghost"
								size="sm"
								disabled={cancel.isPending}
								onClick={() =>
									void cancelInvitation(invitation.id, invitation.email)
								}
							>
								{t("cancel")}
							</Button>
						) : null}
					</li>
				))}
			</ul>
		</section>
	);
}
