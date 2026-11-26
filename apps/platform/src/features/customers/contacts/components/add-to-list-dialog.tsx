"use client";

import { CONTACT_LIST_NAME_MAX } from "@offer-hub/crm";
import { Button } from "@offer-hub/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useAllContactLists } from "../../lists/api/hooks";

export type AddToListChoice = { listId?: string; newListName?: string };

/** "Inserir selecionados em lista": an existing list or a new one by name. */
export function AddToListDialog({
	open,
	onOpenChange,
	count,
	pending,
	onConfirm,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	count: number;
	pending?: boolean;
	onConfirm: (choice: AddToListChoice) => void;
}) {
	const t = useTranslations("Contacts.addToList");
	const lists = useAllContactLists(open);
	const newListId = useId();
	const [listId, setListId] = useState("");
	const [newListName, setNewListName] = useState("");
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (open) {
			setListId("");
			setNewListName("");
			setError(null);
		}
	}, [open]);

	function submit() {
		const name = newListName.trim();
		if (!listId && !name) {
			setError(t("required"));
			return;
		}
		onConfirm(name ? { newListName: name } : { listId });
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="font-heading text-xl">
						{t("title")}
					</DialogTitle>
					<DialogDescription>{t("count", { count })}</DialogDescription>
				</DialogHeader>
				<div className="grid gap-4">
					<div className="grid gap-2">
						<Label>{t("existing")}</Label>
						<Select
							value={listId}
							onValueChange={(value) => {
								setListId(value);
								setNewListName("");
								setError(null);
							}}
						>
							<SelectTrigger aria-label={t("existing")} className="h-9 w-full">
								<SelectValue placeholder={t("placeholder")} />
							</SelectTrigger>
							<SelectContent>
								{(lists.data?.items ?? []).map((list) => (
									<SelectItem key={list.id} value={list.id}>
										{list.name} ({list.memberCount})
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="flex items-center gap-3 text-muted-foreground text-xs uppercase">
						<span className="h-px flex-1 bg-border" />
						{t("or")}
						<span className="h-px flex-1 bg-border" />
					</div>
					<div className="grid gap-2">
						<Label htmlFor={newListId}>{t("newList")}</Label>
						<Input
							id={newListId}
							className="h-9"
							maxLength={CONTACT_LIST_NAME_MAX}
							placeholder={t("newListPlaceholder")}
							value={newListName}
							onChange={(event) => {
								setNewListName(event.target.value);
								if (event.target.value) setListId("");
								setError(null);
							}}
						/>
					</div>
					{error ? <p className="text-destructive text-sm">{error}</p> : null}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						{t("cancel")}
					</Button>
					<Button disabled={pending} onClick={submit}>
						{t("submit")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
