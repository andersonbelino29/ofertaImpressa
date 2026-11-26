"use client";

import { Avatar, AvatarFallback } from "@offer-hub/ui/components/avatar";
import { Badge } from "@offer-hub/ui/components/badge";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import { EmptyState } from "@offer-hub/ui/components/empty-state";
import { Input } from "@offer-hub/ui/components/input";
import { RowActions } from "@offer-hub/ui/components/row-actions";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { SearchIcon, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { authActionCode } from "@/features/admin/lib/auth-action";
import { ScreenError } from "@/features/shell/states/screen-state";
import { useMembers, useRemoveMember, useUpdateMemberRole } from "../api/hooks";
import {
	filterMembers,
	formatDate,
	INVITABLE_ROLES,
	type InvitableRole,
	initials,
	type Member,
	memberActions,
	memberErrorKey,
	roleBadgeVariant,
	roleLabel,
	sortMembers,
} from "../model/members";

type Viewer = {
	userId?: string;
	role?: string;
	canUpdate: boolean;
	canDelete: boolean;
};

/** Members of the organization: role badge or role select, remove with confirmation. */
export function MembersList({ viewer }: { viewer: Viewer }) {
	const t = useTranslations("Members.list");
	const errors = useTranslations("Members.errors");
	const members = useMembers();
	const updateRole = useUpdateMemberRole();
	const remove = useRemoveMember();
	const [search, setSearch] = useState("");
	const [removing, setRemoving] = useState<Member | null>(null);

	async function changeRole(member: Member, role: InvitableRole) {
		try {
			await updateRole.mutateAsync({ memberId: member.id, role });
			toast.success(
				t("roleChanged", { name: member.user.name, role: roleLabel(role) }),
			);
		} catch (error) {
			toast.error(errors(memberErrorKey(authActionCode(error))));
		}
	}

	async function confirmRemove() {
		if (!removing) return;
		try {
			await remove.mutateAsync(removing.id);
			toast.success(t("removed", { name: removing.user.name }));
			setRemoving(null);
		} catch (error) {
			toast.error(errors(memberErrorKey(authActionCode(error))));
		}
	}

	if (members.isError) {
		return (
			<ScreenError
				error={members.error}
				onRetry={() => void members.refetch()}
			/>
		);
	}

	const rows = sortMembers(filterMembers(members.data?.items ?? [], search));

	return (
		<section className="rounded-xl bg-card shadow-sm ring-1 ring-foreground/10">
			<div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
				<div>
					<h2 className="font-heading font-semibold text-lg">{t("title")}</h2>
					<p className="text-muted-foreground text-sm">
						{members.data
							? t("count", { count: members.data.items.length })
							: t("loading")}
					</p>
				</div>
				<div className="relative w-full sm:w-72">
					<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						type="search"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
						placeholder={t("search")}
						aria-label={t("search")}
						className="pl-8"
					/>
				</div>
			</div>

			<div className="hidden grid-cols-[minmax(0,1fr)_11rem_7rem_2.5rem] gap-4 border-b px-5 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide md:grid">
				<span>{t("columnUser")}</span>
				<span>{t("columnRole")}</span>
				<span>{t("columnSince")}</span>
				<span className="sr-only">{t("columnActions")}</span>
			</div>

			{members.isPending ? (
				<div className="space-y-3 p-5">
					{[0, 1, 2].map((row) => (
						<Skeleton key={row} className="h-12 w-full" />
					))}
				</div>
			) : rows.length === 0 ? (
				<EmptyState
					icon={<UsersRound />}
					title={t("emptyTitle")}
					description={t("emptyDescription")}
				/>
			) : (
				<ul className="divide-y">
					{rows.map((member) => {
						const allowed = memberActions(member, viewer);
						return (
							<li
								key={member.id}
								className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1fr)_11rem_7rem_2.5rem] md:gap-4 md:px-5"
							>
								<div className="flex min-w-0 items-center gap-3">
									<Avatar className="size-9">
										<AvatarFallback className="bg-primary/10 font-semibold text-primary text-xs">
											{initials(member.user.name)}
										</AvatarFallback>
									</Avatar>
									<div className="min-w-0">
										<p className="flex items-center gap-2 truncate font-medium text-sm">
											<span className="truncate">{member.user.name}</span>
											{allowed.self ? (
												<Badge variant="secondary">{t("you")}</Badge>
											) : null}
										</p>
										<p className="truncate text-muted-foreground text-xs">
											{member.user.email}
										</p>
									</div>
								</div>
								<div className="col-start-1 row-start-2 md:col-auto md:row-auto">
									{allowed.changeRole && member.role !== "owner" ? (
										<Select
											value={member.role}
											onValueChange={(role) =>
												void changeRole(member, role as InvitableRole)
											}
										>
											<SelectTrigger
												aria-label={t("roleOf", { name: member.user.name })}
												className="h-8 w-40"
											>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												{INVITABLE_ROLES.map((role) => (
													<SelectItem key={role} value={role}>
														{roleLabel(role)}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									) : (
										<Badge variant={roleBadgeVariant(member.role)}>
											{roleLabel(member.role)}
										</Badge>
									)}
								</div>
								<span className="hidden text-muted-foreground text-sm md:block">
									{formatDate(member.createdAt)}
								</span>
								<div className="col-start-2 row-span-2 row-start-1 flex justify-end md:col-auto md:row-auto">
									{allowed.remove ? (
										<RowActions
											label={t("actionsOf", { name: member.user.name })}
											actions={[
												{
													label: t("remove"),
													destructive: true,
													onSelect: () => setRemoving(member),
												},
											]}
										/>
									) : null}
								</div>
							</li>
						);
					})}
				</ul>
			)}

			<ConfirmDialog
				open={removing !== null}
				onOpenChange={(open) => {
					if (!open) setRemoving(null);
				}}
				title={t("removeTitle", { name: removing?.user.name ?? "" })}
				description={t("removeDescription")}
				confirmLabel={t("remove")}
				cancelLabel={t("cancel")}
				variant="destructive"
				pending={remove.isPending}
				onConfirm={() => void confirmRemove()}
			/>
		</section>
	);
}
