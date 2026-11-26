"use client";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@offer-hub/ui/components/dialog";
import { Label } from "@offer-hub/ui/components/label";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ALL_STORES } from "@/features/shell/stores/store-options";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { WelcomeMessageEditor } from "./welcome-message-editor";

/** "Configurar mensagem de boas-vindas": store select + the editor. */
export function WelcomeDialog({
	open,
	onOpenChange,
	initialStoreId,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	initialStoreId?: string;
}) {
	const t = useTranslations("Contacts.welcome");
	const stores = useStoreOptions();
	const [storeId, setStoreId] = useState("");

	useEffect(() => {
		if (!open) return;
		const preferred =
			initialStoreId && initialStoreId !== ALL_STORES ? initialStoreId : "";
		setStoreId(preferred || stores.data?.[0]?.id || "");
	}, [open, initialStoreId, stores.data]);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle className="font-heading text-xl">
						{t("title")}
					</DialogTitle>
					<DialogDescription>{t("hint")}</DialogDescription>
				</DialogHeader>
				<div className="grid gap-2">
					<Label>{t("store")}</Label>
					<StoreSelect
						value={storeId}
						onChange={setStoreId}
						allowAll={false}
						label={t("store")}
						placeholder={t("storePlaceholder")}
						className="sm:w-full"
					/>
				</div>
				{storeId ? (
					<WelcomeMessageEditor key={storeId} storeId={storeId} />
				) : (
					<p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
						{t("selectStore")}
					</p>
				)}
			</DialogContent>
		</Dialog>
	);
}
