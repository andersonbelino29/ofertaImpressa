"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Input } from "@offer-hub/ui/components/input";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { authActionCode } from "@/features/admin/lib/auth-action";
import { useInviteMember } from "../api/hooks";
import {
	type InviteValues,
	inviteSchema,
	memberErrorKey,
} from "../model/members";
import { RoleOptionCards } from "./role-option-cards";

/** E-mail + Administrador/Operador → Better Auth invitation. */
export function InviteMemberDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("Members.invite");
	const errors = useTranslations("Members.errors");
	const invite = useInviteMember();
	const schema = useMemo(() => inviteSchema(t), [t]);
	const form = useForm<InviteValues>({
		resolver: zodResolver(schema),
		defaultValues: { email: "", role: "member" },
		mode: "onTouched",
	});

	async function onSubmit(values: InviteValues) {
		try {
			await invite.mutateAsync(values);
		} catch (error) {
			const key = memberErrorKey(authActionCode(error));
			if (key === "alreadyMember" || key === "alreadyInvited") {
				form.setError("email", { message: errors(key) });
				return;
			}
			toast.error(errors(key));
			return;
		}
		toast.success(t("sent", { email: values.email }));
		form.reset();
		onOpenChange(false);
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next) form.reset();
				onOpenChange(next);
			}}
		>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>{t("description")}</DialogDescription>
				</DialogHeader>
				<Form {...form}>
					<form
						onSubmit={form.handleSubmit(onSubmit)}
						className="space-y-5"
						noValidate
					>
						<FormField
							control={form.control}
							name="email"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("email")}</FormLabel>
									<FormControl>
										<Input
											type="email"
											autoComplete="off"
											placeholder={t("emailPlaceholder")}
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="role"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("role")}</FormLabel>
									<RoleOptionCards
										value={field.value}
										onChange={field.onChange}
									/>
								</FormItem>
							)}
						/>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => onOpenChange(false)}
							>
								{t("cancel")}
							</Button>
							<Button type="submit" disabled={form.formState.isSubmitting}>
								{form.formState.isSubmitting ? t("sending") : t("submit")}
							</Button>
						</DialogFooter>
					</form>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
