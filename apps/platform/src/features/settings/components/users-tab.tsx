"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Avatar, AvatarFallback } from "@offer-hub/ui/components/avatar";
import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Input } from "@offer-hub/ui/components/input";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { ArrowRight, UserRound, UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useMembers } from "@/features/admin/members/api/hooks";
import {
	initials,
	roleBadgeVariant,
	roleLabel,
	sortMembers,
} from "@/features/admin/members/model/members";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { useUpdateName } from "../api/hooks";
import { type ProfileValues, profileSchema } from "../model/profile";
import { SettingsCard, StatusPill } from "./settings-card";

const TEAM_PREVIEW = 5;

/** Usuários: your profile and a summary of the team. */
export function UsersTab({
	role,
	canReadMembers,
}: {
	role?: string;
	canReadMembers: boolean;
}) {
	return (
		<div className="grid @3xl/main:grid-cols-2 gap-4">
			<ProfileCard role={role} />
			{canReadMembers ? <TeamCard /> : null}
		</div>
	);
}

function ProfileCard({ role }: { role?: string }) {
	const t = useTranslations("Settings.profile");
	const { data: session, isPending } = authClient.useSession();
	const user = session?.user;
	return (
		<SettingsCard
			icon={UserRound}
			title={t("title")}
			badge={<StatusPill tone="success">{t("current")}</StatusPill>}
			description={t("description")}
		>
			{isPending || !user ? (
				<Skeleton className="h-28 w-full" />
			) : (
				<>
					<div className="flex items-center gap-3">
						<Avatar className="size-12">
							<AvatarFallback className="bg-primary/10 font-semibold text-primary">
								{initials(user.name || user.email)}
							</AvatarFallback>
						</Avatar>
						<div className="min-w-0">
							<h3 className="truncate font-semibold">
								{user.name || t("fallbackName")}
							</h3>
							<p className="truncate text-muted-foreground text-sm">
								{user.email}
							</p>
							{role ? (
								<Badge variant={roleBadgeVariant(role)} className="mt-1">
									{roleLabel(role)}
								</Badge>
							) : null}
						</div>
					</div>
					<ProfileForm key={user.id} name={user.name} />
				</>
			)}
		</SettingsCard>
	);
}

function ProfileForm({ name }: { name: string }) {
	const t = useTranslations("Settings.profile");
	const update = useUpdateName();
	const schema = useMemo(() => profileSchema(t), [t]);
	const form = useForm<ProfileValues>({
		resolver: zodResolver(schema),
		defaultValues: { name },
		mode: "onTouched",
	});

	async function onSubmit(values: ProfileValues) {
		try {
			await update.mutateAsync(values.name.trim());
		} catch {
			toast.error(t("saveError"));
			return;
		}
		toast.success(t("saved"));
	}

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit(onSubmit)}
				className="flex flex-col gap-3 sm:flex-row sm:items-start"
				noValidate
			>
				<FormField
					control={form.control}
					name="name"
					render={({ field }) => (
						<FormItem className="flex-1">
							<FormLabel>{t("name")}</FormLabel>
							<FormControl>
								<Input autoComplete="name" maxLength={80} {...field} />
							</FormControl>
							<FormMessage />
						</FormItem>
					)}
				/>
				<Button
					type="submit"
					className="sm:mt-[1.375rem]"
					disabled={form.formState.isSubmitting}
				>
					{form.formState.isSubmitting ? t("saving") : t("save")}
				</Button>
			</form>
		</Form>
	);
}

function TeamCard() {
	const t = useTranslations("Settings.team");
	const members = useMembers();
	const items = sortMembers(members.data?.items ?? []);
	return (
		<SettingsCard
			icon={UsersRound}
			title={t("title")}
			description={t("description")}
			action={
				<Link
					href="/admin/members"
					className="inline-flex items-center gap-1 font-medium text-primary text-sm hover:underline"
				>
					{t("manage")}
					<ArrowRight className="size-3.5" />
				</Link>
			}
		>
			{members.isPending ? (
				<Skeleton className="h-28 w-full" />
			) : members.isError ? (
				<p className="text-muted-foreground text-sm">{t("loadError")}</p>
			) : (
				<>
					<p className="text-sm">
						{t("count", { count: members.data?.items.length ?? 0 })}
					</p>
					<ul className="divide-y rounded-lg ring-1 ring-foreground/10">
						{items.slice(0, TEAM_PREVIEW).map((member) => (
							<li key={member.id} className="flex items-center gap-3 p-3">
								<Avatar className="size-8">
									<AvatarFallback className="bg-muted text-xs">
										{initials(member.user.name)}
									</AvatarFallback>
								</Avatar>
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium text-sm">
										{member.user.name}
									</p>
									<p className="truncate text-muted-foreground text-xs">
										{member.user.email}
									</p>
								</div>
								<Badge variant={roleBadgeVariant(member.role)}>
									{roleLabel(member.role)}
								</Badge>
							</li>
						))}
					</ul>
					<Button asChild variant="outline" className="self-start">
						<Link href="/admin/members">{t("invite")}</Link>
					</Button>
				</>
			)}
		</SettingsCard>
	);
}
