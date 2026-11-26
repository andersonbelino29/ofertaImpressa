"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
	CONTACT_LIST_DESCRIPTION_MAX,
	CONTACT_LIST_NAME_MAX,
} from "@offer-hub/crm";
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
import { Textarea } from "@offer-hub/ui/components/textarea";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { formErrorsFromProblem } from "../../contacts/model/problem";
import { useCreateContactList, useUpdateContactList } from "../api/hooks";
import {
	emptyListForm,
	LIST_FORM_FIELDS,
	type ListFormValues,
	listFormSchema,
	listFormValues,
	toListInput,
	toListPatch,
} from "../model/list-form";
import type { ContactList } from "../model/types";
import { ContactPicker } from "./contact-picker";

/** "Nova lista" (with contact selection) and "Editar lista" (name, description). */
export function ListFormDialog({
	open,
	onOpenChange,
	list,
	onSaved,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	list?: ContactList | null;
	onSaved?: (list: ContactList) => void;
}) {
	const t = useTranslations("Contacts.lists.create");
	const edit = useTranslations("Contacts.lists.edit");
	const showError = useApiErrorToast();
	const create = useCreateContactList();
	const update = useUpdateContactList();
	const editing = Boolean(list);
	const pending = create.isPending || update.isPending;
	const [contactIds, setContactIds] = useState<string[]>([]);
	const form = useForm<ListFormValues>({
		resolver: zodResolver(listFormSchema),
		defaultValues: list ? listFormValues(list) : emptyListForm(),
		mode: "onTouched",
	});

	useEffect(() => {
		if (open) {
			form.reset(list ? listFormValues(list) : emptyListForm());
			setContactIds([]);
		}
	}, [open, list, form]);

	const submit = form.handleSubmit(async (values) => {
		try {
			const saved = list
				? await update.mutateAsync({ id: list.id, input: toListPatch(values) })
				: await create.mutateAsync(toListInput(values, contactIds));
			toast.success(
				list ? edit("updated", { name: saved.name }) : t("created"),
			);
			onSaved?.(saved);
			onOpenChange(false);
		} catch (error) {
			if (error instanceof ApiError) {
				const mapped = formErrorsFromProblem(error, LIST_FORM_FIELDS);
				for (const field of mapped.fields) {
					if (field.name === "contactIds") {
						toast.error(field.message);
						continue;
					}
					form.setError(
						field.name as keyof ListFormValues,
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
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle className="font-heading text-xl">
						{editing ? edit("title") : t("title")}
					</DialogTitle>
					{editing ? null : <DialogDescription>{t("help")}</DialogDescription>}
				</DialogHeader>
				<Form {...form}>
					<form
						noValidate
						className="grid min-w-0 gap-4"
						onSubmit={(event) => void submit(event)}
					>
						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("name")}</FormLabel>
									<FormControl>
										<Input
											className="h-8"
											maxLength={CONTACT_LIST_NAME_MAX}
											placeholder={t("namePlaceholder")}
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						<FormField
							control={form.control}
							name="description"
							render={({ field }) => (
								<FormItem>
									<FormLabel>{t("description")}</FormLabel>
									<FormControl>
										<Textarea
											rows={2}
											maxLength={CONTACT_LIST_DESCRIPTION_MAX}
											placeholder={t("descriptionPlaceholder")}
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
						{editing ? null : (
							<ContactPicker
								value={contactIds}
								onChange={setContactIds}
								enabled={open}
								texts={{
									search: t("search"),
									searchPlaceholder: t("searchPlaceholder"),
									selectAll: t("selectAll"),
									clear: t("clear"),
									selected: t("selected", { count: contactIds.length }),
									empty: t("empty"),
									noResults: t("noResults"),
								}}
							/>
						)}
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={() => onOpenChange(false)}
							>
								{t("cancel")}
							</Button>
							<Button type="submit" disabled={pending}>
								{editing
									? pending
										? edit("submitting")
										: edit("submit")
									: pending
										? t("submitting")
										: t("submit")}
							</Button>
						</DialogFooter>
					</form>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
