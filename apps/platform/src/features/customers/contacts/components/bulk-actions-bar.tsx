"use client";

import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import { ChevronDown, ListPlus, Trash2, UserX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useBulkContacts } from "../api/hooks";
import { type AddToListChoice, AddToListDialog } from "./add-to-list-dialog";

/** "AÇÕES EM MASSA" over the selected contacts. */
export function BulkActionsBar({
	selectedIds,
	onClear,
	canUpdate,
	canDelete,
}: {
	selectedIds: string[];
	onClear: () => void;
	canUpdate: boolean;
	canDelete: boolean;
}) {
	const t = useTranslations("Contacts.bulk");
	const showError = useApiErrorToast();
	const bulk = useBulkContacts();
	const [confirming, setConfirming] = useState(false);
	const [addingToList, setAddingToList] = useState(false);
	const count = selectedIds.length;

	async function run(
		action: "inactivate" | "delete" | "add_to_list",
		choice: AddToListChoice = {},
	) {
		try {
			const result = await bulk.mutateAsync({
				action,
				contactIds: selectedIds,
				...choice,
			});
			const key =
				action === "inactivate"
					? "inactivated"
					: action === "delete"
						? "deleted"
						: "added";
			toast.success(t(key, { count: result.affected }));
			setConfirming(false);
			setAddingToList(false);
			onClear();
		} catch (error) {
			if (error instanceof ApiError) {
				const field = error.errors[0];
				if (field) {
					toast.error(field.message);
					return;
				}
			}
			showError(error);
		}
	}

	if (count === 0) {
		return (
			<p className="text-muted-foreground text-sm" data-testid="bulk-hint">
				{t("hint")}
			</p>
		);
	}

	return (
		<div className="flex min-w-0 flex-wrap items-center gap-2">
			<span className="font-medium text-sm">{t("selected", { count })}</span>
			{canUpdate || canDelete ? (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button size="sm" variant="outline" disabled={bulk.isPending}>
							{t("menu")}
							<ChevronDown data-icon="inline-end" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start">
						{canUpdate ? (
							<>
								<DropdownMenuItem onClick={() => void run("inactivate")}>
									<UserX />
									{t("inactivate")}
								</DropdownMenuItem>
								<DropdownMenuItem onClick={() => setAddingToList(true)}>
									<ListPlus />
									{t("addToList")}
								</DropdownMenuItem>
							</>
						) : null}
						{canDelete ? (
							<>
								{canUpdate ? <DropdownMenuSeparator /> : null}
								<DropdownMenuItem
									variant="destructive"
									onClick={() => setConfirming(true)}
								>
									<Trash2 />
									{t("delete")}
								</DropdownMenuItem>
							</>
						) : null}
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
			<Button size="sm" variant="ghost" onClick={onClear}>
				<X data-icon="inline-start" />
				{t("clear")}
			</Button>
			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={t("confirmDelete", { count })}
				description={t("confirmDeleteDescription")}
				confirmLabel={t("confirm")}
				cancelLabel={t("cancel")}
				variant="destructive"
				pending={bulk.isPending}
				onConfirm={() => void run("delete")}
			/>
			<AddToListDialog
				open={addingToList}
				onOpenChange={setAddingToList}
				count={count}
				pending={bulk.isPending}
				onConfirm={(choice) => void run("add_to_list", choice)}
			/>
		</div>
	);
}
