"use client";

import { Button } from "@offer-hub/ui/components/button";
import { formFieldLabelClass } from "@offer-hub/ui/components/form-section";
import { Spinner } from "@offer-hub/ui/components/spinner";
import { ImageUp, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Logo } from "@/features/shell/logo";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useUploadLogo } from "../../shared/api/hooks";
import { EntityAvatar } from "../../shared/components/entity-avatar";
import { LOGO_ACCEPT, logoFileError } from "../model/logo";
import type { StoreFormValues } from "../model/store-form";

/** Logo do Totem: upload with preview, "Remover logo", "Padrão OfertaHub" when none. */
export function LogoField() {
	const t = useTranslations("Stores.form.logo");
	const form = useFormContext<StoreFormValues>();
	const logoUrl = useWatch({ control: form.control, name: "logoUrl" });
	const name = useWatch({ control: form.control, name: "name" });
	const upload = useUploadLogo();
	const showError = useApiErrorToast();
	const input = useRef<HTMLInputElement>(null);
	const id = useId();
	const error = form.formState.errors.logoUrl?.message;

	async function onFile(file: File | undefined) {
		if (!file) return;
		const problem = logoFileError(file);
		if (problem) {
			form.setError("logoUrl", { message: t(problem) });
			return;
		}
		try {
			const result = await upload.mutateAsync(file);
			form.clearErrors("logoUrl");
			form.setValue("logoUrl", result.url, { shouldDirty: true });
		} catch (err) {
			showError(err);
		} finally {
			if (input.current) input.current.value = "";
		}
	}

	return (
		<div className="grid gap-2">
			<label htmlFor={id} className={formFieldLabelClass}>
				{t("label")}
			</label>
			<div className="flex min-w-0 flex-wrap items-center gap-3 rounded-lg border border-dashed p-3">
				<div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted/50">
					{logoUrl ? (
						<EntityAvatar
							name={name || "Logo"}
							logoUrl={logoUrl}
							className="size-14"
						/>
					) : (
						<Logo crop="mark" className="size-8" />
					)}
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<span className="font-medium text-sm">
						{logoUrl ? t("custom") : t("default")}
					</span>
					<span className="text-muted-foreground text-xs">{t("hint")}</span>
				</div>
				<div className="flex flex-wrap gap-2">
					<input
						ref={input}
						id={id}
						type="file"
						accept={LOGO_ACCEPT}
						className="sr-only"
						onChange={(event) => void onFile(event.target.files?.[0])}
					/>
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={upload.isPending}
						onClick={() => input.current?.click()}
					>
						{upload.isPending ? <Spinner /> : <ImageUp />}
						{upload.isPending
							? t("uploading")
							: logoUrl
								? t("change")
								: t("upload")}
					</Button>
					{logoUrl ? (
						<Button
							type="button"
							variant="ghost"
							size="sm"
							className="text-destructive"
							onClick={() =>
								form.setValue("logoUrl", null, { shouldDirty: true })
							}
						>
							<Trash2 />
							{t("remove")}
						</Button>
					) : null}
				</div>
			</div>
			{error ? (
				<p className="text-destructive text-sm" role="alert">
					{error}
				</p>
			) : null}
		</div>
	);
}
