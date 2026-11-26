"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { PageHeader } from "@/features/shell/page-header";
import { ForbiddenState } from "@/features/shell/states/screen-state";
import { InvitationsCard } from "../components/invitations-card";
import { InviteMemberDialog } from "../components/invite-member-dialog";
import { MembersList } from "../components/members-list";

/** Administração › Usuários. */
export function MembersPage() {
	const t = useTranslations("Members.page");
	const { me, can, isLoading } = usePermissions();
	const [inviting, setInviting] = useState(false);

	if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
	if (!can("member:read")) return <ForbiddenState />;

	const canInvite = can("invitation:create");

	return (
		<div className="flex min-w-0 flex-col gap-6">
			<PageHeader
				eyebrow={t("eyebrow")}
				title={t("title")}
				description={t("description")}
				actions={
					canInvite ? (
						<Button onClick={() => setInviting(true)}>
							<UserPlus data-icon="inline-start" />
							{t("invite")}
						</Button>
					) : null
				}
			/>
			<MembersList
				viewer={{
					userId: me?.user?.id,
					role: me?.role,
					canUpdate: can("member:update"),
					canDelete: can("member:delete"),
				}}
			/>
			{canInvite ? (
				<InvitationsCard canCancel={can("invitation:cancel")} />
			) : null}
			<InviteMemberDialog open={inviting} onOpenChange={setInviting} />
		</div>
	);
}
