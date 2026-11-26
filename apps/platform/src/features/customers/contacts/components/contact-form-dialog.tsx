"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CONTACT_TAGS_MAX } from "@offer-hub/crm";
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
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { Input } from "@offer-hub/ui/components/input";
import { Switch } from "@offer-hub/ui/components/switch";
import { Textarea } from "@offer-hub/ui/components/textarea";
import {
	ToggleGroup,
	ToggleGroupItem,
} from "@offer-hub/ui/components/toggle-group";
import { cn } from "@offer-hub/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useSaveContact } from "../api/hooks";
import {
	CONTACT_FORM_FIELDS,
	type ContactFormValues,
	contactFormSchema,
	contactFormValues,
	emptyContactForm,
	toContactInput,
} from "../model/contact-form";
import { maskWhatsappInput } from "../model/format";
import { formErrorsFromProblem } from "../model/problem";
import type { Contact } from "../model/types";
import { TagsInput } from "./tags-input";

/** "Novo contato" (with store) and "Editar contato" in one dialog. */
export function ContactFormDialog({
	open,
	onOpenChange,
	contact,
	defaultStoreId = "",
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Editing when present. */
	contact?: Contact | null;
	defaultStoreId?: string;
	onSaved?: (contact: Contact) => void;
}) {
	const t = useTranslations("Contacts.form");
	const showError = useApiErrorToast();
	const save = useSaveContact();
	const editing = Boolean(contact);
	const form = useForm<ContactFormValues>({
		resolver: zodResolver(contactFormSchema),
		defaultValues: contact
			? contactFormValues(contact)
			: emptyContactForm(defaultStoreId),
		mode: "onTouched",
	});

	useEffect(() => {
		if (open)
			form.reset(
				contact ? contactFormValues(contact) : emptyContactForm(defaultStoreId),
			);
	}, [open, contact, defaultStoreId, form]);

	const submit = form.handleSubmit(async (values) => {
		if (!editing && !values.storeId) {
			form.setError("storeId", {
				type: "required",
				message: t("storePlaceholder"),
			});
			return;
		}
		try {
			const saved = await save.mutateAsync({
				id: contact?.id,
				input: toContactInput(values),
			});
			toast.success(
				editing
					? t("updated", { name: saved.name })
					: t("created", { name: saved.name }),
			);
			onSaved?.(saved);
			onOpenChange(false);
		} catch (error) {
			if (error instanceof ApiError) {
				const mapped = formErrorsFromProblem(error, CONTACT_FORM_FIELDS);
				for (const field of mapped.fields) {
					form.setError(
						field.name as keyof ContactFormValues,
						{ type: "server", message: field.message },
						{ shouldFocus: true },
					);
				}
				if (mapped.handled) return;
			}
			showError(error);
		}
	});

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle className="font-heading text-xl">
						{editing ? t("editTitle") : t("newTitle")}
					</DialogTitle>
					{editing ? null : (
						<DialogDescription>{t("newDescription")}</DialogDescription>
					)}
				</DialogHeader>
				<Form {...form}>
					<form
						noValidate
						className="grid gap-4"
						onSubmit={(event) => void submit(event)}
					>
						{editing ? null : (
							<FormField
								control={form.control}
								name="storeId"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("store")}</FormLabel>
										<StoreSelect
											value={field.value}
											onChange={field.onChange}
											allowAll={false}
											label={t("store")}
											placeholder={t("storePlaceholder")}
											className="h-8 sm:w-full"
										/>
										<FormMessage />
									</FormItem>
								)}
							/>
						)}
						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("name")}</FormLabel>
									<FormControl>
										<Input
											className="h-8"
											placeholder={t("namePlaceholder")}
											autoComplete="off"
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<div className="grid gap-4 sm:grid-cols-2">
							<FormField
								control={form.control}
								name="whatsapp"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("whatsapp")}</FormLabel>
										<FormControl>
											<Input
												className="h-8"
												inputMode="tel"
												placeholder={t("whatsappPlaceholder")}
												{...field}
												onChange={(event) =>
													field.onChange(maskWhatsappInput(event.target.value))
												}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="status"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("status")}</FormLabel>
										<ToggleGroup
											type="single"
											aria-label={t("status")}
											spacing={2}
											className="w-full"
											value={field.value}
											onValueChange={(value) => {
												if (value) field.onChange(value);
											}}
										>
											{(["active", "inactive"] as const).map((status) => (
												<ToggleGroupItem
													key={status}
													value={status}
													variant="outline"
													className={cn(
														"h-8 flex-1 font-semibold text-xs tracking-wide",
														status === "active"
															? "data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
															: "data-[state=on]:border-destructive data-[state=on]:bg-destructive data-[state=on]:text-white",
													)}
												>
													{t(status)}
												</ToggleGroupItem>
											))}
										</ToggleGroup>
									</FormItem>
								)}
							/>
						</div>
						<FormField
							control={form.control}
							name="tags"
							render={({ field, fieldState }) => (
								<FormItem>
									<FormLabel>{t("tags")}</FormLabel>
									<FormControl>
										<TagsInput
											value={field.value}
											onChange={field.onChange}
											onBlur={field.onBlur}
											max={CONTACT_TAGS_MAX}
											invalid={Boolean(fieldState.error)}
										/>
									</FormControl>
									<FormDescription>{t("tagsHint")}</FormDescription>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="notes"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("notes")}</FormLabel>
									<FormControl>
										<Textarea
											rows={3}
											placeholder={t("notesPlaceholder")}
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="consent"
							render={({ field }) => (
								<FormItem className="flex items-start justify-between gap-4 rounded-lg bg-muted/50 p-3 ring-1 ring-foreground/5">
									<div className="grid gap-1">
										<FormLabel>{t("consent")}</FormLabel>
										<FormDescription>{t("consentHint")}</FormDescription>
									</div>
									<FormControl>
										<Switch
											checked={field.value}
											onCheckedChange={field.onChange}
										/>
									</FormControl>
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
							<Button type="submit" disabled={save.isPending}>
								{save.isPending ? t("saving") : t("save")}
							</Button>
						</DialogFooter>
					</form>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
