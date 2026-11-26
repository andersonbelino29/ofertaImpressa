"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useAddListMembers } from "../api/hooks";
import type { ContactList } from "../model/types";
import { ContactPicker } from "./contact-picker";

/** "Adicionar contatos — {lista}": only contacts not yet in the list. */
export function AddMembersDialog({
	list,
	open,
	onOpenChange,
}: {
	list: ContactList;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const t = useTranslations("Contacts.lists.add");
	const create = useTranslations("Contacts.lists.create");
	const showError = useApiErrorToast();
	const add = useAddListMembers();
	const [contactIds, setContactIds] = useState<string[]>([]);

	useEffect(() => {
		if (open) setContactIds([]);
	}, [open]);

	async function submit() {
		try {
			const result = await add.mutateAsync({ id: list.id, contactIds });
			toast.success(t("added", { count: result.added }));
			onOpenChange(false);
		} catch (error) {
			if (error instanceof ApiError && error.errors[0]) {
				toast.error(error.errors[0].message);
				return;
			}
			showError(error);
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-xl">
				<DialogHeader>
					<DialogTitle className="font-heading text-xl">
						{t("title", { name: list.name })}
					</DialogTitle>
					<DialogDescription>{t("description")}</DialogDescription>
				</DialogHeader>
				<ContactPicker
					value={contactIds}
					onChange={setContactIds}
					excludeListId={list.id}
					enabled={open}
					texts={{
						search: t("search"),
						searchPlaceholder: t("search"),
						selectAll: t("selectAll"),
						clear: t("clear"),
						selected: create("selected", { count: contactIds.length }),
						empty: t("empty"),
						noResults: t("noResults"),
					}}
				/>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						{t("cancel")}
					</Button>
					<Button
						disabled={contactIds.length === 0 || add.isPending}
						onClick={() => void submit()}
					>
						{t("submit", { count: contactIds.length })}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
