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
import {
	RadioGroup,
	RadioGroupItem,
} from "@offer-hub/ui/components/radio-group";
import { cn } from "@offer-hub/ui/lib/utils";
import { AlertTriangle, Check, Copy } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useCreateApiKey } from "../api/hooks";
import {
	API_KEY_HEADER,
	API_KEY_PROFILES,
	type CreateApiKeyValues,
	type CreatedApiKey,
	createApiKeySchema,
} from "../model/api-keys";

/** Name + profile → the key, shown once with a copy button. */
export function CreateApiKeyDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("ApiKeys.create");
	const profiles = useTranslations("ApiKeys.profiles");
	const create = useCreateApiKey();
	const apiError = useApiErrorToast();
	const [created, setCreated] = useState<CreatedApiKey | null>(null);
	const [copied, setCopied] = useState(false);
	const schema = useMemo(() => createApiKeySchema(t), [t]);
	const form = useForm<CreateApiKeyValues>({
		resolver: zodResolver(schema),
		defaultValues: { name: "", profile: "readonly" },
		mode: "onTouched",
	});

	function close(next: boolean) {
		if (!next) {
			form.reset();
			setCreated(null);
			setCopied(false);
		}
		onOpenChange(next);
	}

	async function onSubmit(values: CreateApiKeyValues) {
		try {
			setCreated(await create.mutateAsync(values));
		} catch (error) {
			apiError(error);
		}
	}

	async function copy() {
		if (!created) return;
		await navigator.clipboard?.writeText(created.key);
		setCopied(true);
	}

	return (
		<Dialog open={open} onOpenChange={close}>
			<DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
				{created ? (
					<>
						<DialogHeader>
							<DialogTitle>{t("createdTitle")}</DialogTitle>
							<DialogDescription>
								{t("createdDescription", { header: API_KEY_HEADER })}
							</DialogDescription>
						</DialogHeader>
						<div className="flex items-start gap-2 rounded-lg bg-chart-4/15 p-3 text-sm">
							<AlertTriangle className="mt-0.5 size-4 shrink-0" />
							<span>{t("onceWarning")}</span>
						</div>
						<div className="flex gap-2">
							<Input
								readOnly
								value={created.key}
								aria-label={t("keyLabel")}
								className="font-mono text-xs"
								onFocus={(event) => event.currentTarget.select()}
							/>
							<Button
								type="button"
								onClick={() => void copy()}
								className="shrink-0"
							>
								{copied ? (
									<Check data-icon="inline-start" />
								) : (
									<Copy data-icon="inline-start" />
								)}
								{copied ? t("copied") : t("copy")}
							</Button>
						</div>
						<DialogFooter>
							<Button variant="outline" onClick={() => close(false)}>
								{t("done")}
							</Button>
						</DialogFooter>
					</>
				) : (
					<>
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
									name="name"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{t("name")}</FormLabel>
											<FormControl>
												<Input
													placeholder={t("namePlaceholder")}
													maxLength={32}
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="profile"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{t("profile")}</FormLabel>
											<RadioGroup
												value={field.value}
												onValueChange={field.onChange}
												className="grid gap-2"
											>
												{API_KEY_PROFILES.map((profile) => (
													<label
														key={profile}
														htmlFor={`key-profile-${profile}`}
														className={cn(
															"flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-foreground/10 hover:bg-muted/50",
															field.value === profile &&
																"bg-primary/5 ring-2 ring-primary",
														)}
													>
														<RadioGroupItem
															id={`key-profile-${profile}`}
															value={profile}
															className="mt-0.5"
														/>
														<span className="grid gap-0.5">
															<span className="font-medium text-sm">
																{profiles(`${profile}.label`)}
															</span>
															<span className="text-muted-foreground text-xs">
																{profiles(`${profile}.description`)}
															</span>
														</span>
													</label>
												))}
											</RadioGroup>
										</FormItem>
									)}
								/>
								<DialogFooter>
									<Button
										type="button"
										variant="outline"
										onClick={() => close(false)}
									>
										{t("cancel")}
									</Button>
									<Button type="submit" disabled={form.formState.isSubmitting}>
										{form.formState.isSubmitting ? t("creating") : t("submit")}
									</Button>
								</DialogFooter>
							</form>
						</Form>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
