"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { KeyRound, Laptop, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { authActionCode } from "@/features/admin/lib/auth-action";
import { PasswordInput } from "@/features/auth/components/password-input";
import { PasswordRequirements } from "@/features/auth/components/password-requirements";
import { authErrorKey } from "@/features/auth/model/auth-errors";
import { authClient } from "@/lib/auth-client";
import {
	useChangePassword,
	useRevokeOtherSessions,
	useSessions,
} from "../api/hooks";
import {
	type ChangePasswordValues,
	changePasswordSchema,
	describeUserAgent,
	formatDateTime,
} from "../model/profile";
import { SettingsCard } from "./settings-card";

/** Segurança: change the password and end the other sessions. */
export function SecurityTab() {
	return (
		<div className="grid @3xl/main:grid-cols-2 gap-4">
			<ChangePasswordCard />
			<SessionsCard />
		</div>
	);
}

const PASSWORD_DEFAULTS: ChangePasswordValues = {
	currentPassword: "",
	password: "",
	confirmPassword: "",
	revokeOtherSessions: true,
};

function ChangePasswordCard() {
	const t = useTranslations("Settings.password");
	const validation = useTranslations("Auth.validation");
	const errors = useTranslations("Auth.errors");
	const { data: session } = authClient.useSession();
	const change = useChangePassword();
	const schema = useMemo(() => changePasswordSchema(validation), [validation]);
	const form = useForm<ChangePasswordValues>({
		resolver: zodResolver(schema),
		defaultValues: PASSWORD_DEFAULTS,
		mode: "onTouched",
	});
	const password = useWatch({ control: form.control, name: "password" }) ?? "";

	async function onSubmit(values: ChangePasswordValues) {
		try {
			await change.mutateAsync({
				currentPassword: values.currentPassword,
				newPassword: values.password,
				revokeOtherSessions: values.revokeOtherSessions,
			});
		} catch (error) {
			const key = authErrorKey({ code: authActionCode(error) });
			if (key === "invalidPassword" || key === "invalidCredentials") {
				form.setError("currentPassword", {
					message: errors("invalidPassword"),
				});
				return;
			}
			toast.error(errors(key));
			return;
		}
		form.reset(PASSWORD_DEFAULTS);
		toast.success(t("saved"));
	}

	return (
		<SettingsCard
			icon={KeyRound}
			title={t("title")}
			description={t("account", { email: session?.user.email ?? "…" })}
		>
			<Form {...form}>
				<form
					onSubmit={form.handleSubmit(onSubmit)}
					className="flex flex-col gap-4"
					noValidate
				>
					<FormField
						control={form.control}
						name="currentPassword"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("current")}</FormLabel>
								<FormControl>
									<PasswordInput
										autoComplete="current-password"
										className="h-9"
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="password"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("new")}</FormLabel>
								<FormControl>
									<PasswordInput
										autoComplete="new-password"
										className="h-9"
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					{password.length > 0 ? (
						<PasswordRequirements password={password} />
					) : null}
					<FormField
						control={form.control}
						name="confirmPassword"
						render={({ field }) => (
							<FormItem>
								<FormLabel>{t("confirm")}</FormLabel>
								<FormControl>
									<PasswordInput
										autoComplete="new-password"
										className="h-9"
										{...field}
									/>
								</FormControl>
								<FormMessage />
							</FormItem>
						)}
					/>
					<FormField
						control={form.control}
						name="revokeOtherSessions"
						render={({ field }) => (
							<FormItem className="flex flex-row items-center gap-2 space-y-0">
								<FormControl>
									<Checkbox
										checked={field.value}
										onCheckedChange={(checked) =>
											field.onChange(checked === true)
										}
									/>
								</FormControl>
								<FormLabel className="font-normal text-sm normal-case tracking-normal">
									{t("revokeOthers")}
								</FormLabel>
							</FormItem>
						)}
					/>
					<Button
						type="submit"
						className="self-end"
						disabled={form.formState.isSubmitting}
					>
						{form.formState.isSubmitting ? t("saving") : t("save")}
					</Button>
				</form>
			</Form>
		</SettingsCard>
	);
}

function SessionsCard() {
	const t = useTranslations("Settings.sessions");
	const { data: current } = authClient.useSession();
	const sessions = useSessions();
	const revoke = useRevokeOtherSessions();
	const currentToken = current?.session.token;
	const others = (sessions.data ?? []).filter(
		(item) => item.token !== currentToken,
	);

	async function revokeOthers() {
		try {
			await revoke.mutateAsync();
		} catch {
			toast.error(t("error"));
			return;
		}
		toast.success(t("revoked"));
	}

	return (
		<SettingsCard
			icon={MonitorSmartphone}
			title={t("title")}
			description={t("description")}
		>
			{sessions.isPending ? (
				<Skeleton className="h-28 w-full" />
			) : sessions.isError ? (
				<p className="text-muted-foreground text-sm">{t("loadError")}</p>
			) : (
				<ul className="divide-y rounded-lg ring-1 ring-foreground/10">
					{(sessions.data ?? []).map((item) => {
						const isCurrent = item.token === currentToken;
						return (
							<li key={item.id} className="flex items-center gap-3 p-3">
								<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
									<Laptop className="size-4" />
								</span>
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium text-sm">
										{describeUserAgent(item.userAgent) ?? t("unknownDevice")}
									</p>
									<p className="truncate text-muted-foreground text-xs">
										{[
											item.ipAddress,
											t("since", { date: formatDateTime(item.createdAt) }),
										]
											.filter(Boolean)
											.join(" · ")}
									</p>
								</div>
								{isCurrent ? (
									<Badge variant="secondary">{t("current")}</Badge>
								) : null}
							</li>
						);
					})}
				</ul>
			)}
			<Button
				variant="outline"
				className="mt-auto self-start"
				disabled={revoke.isPending || others.length === 0}
				onClick={() => void revokeOthers()}
			>
				{t("revokeOthers")}
			</Button>
		</SettingsCard>
	);
}
