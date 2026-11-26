"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Spinner } from "@offer-hub/ui/components/spinner";
import { FileSearch } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useCnpjLookup } from "../api/hooks";
import { normalizeLookupCnpj } from "../model/lookup";
import type { CnpjLookup } from "../model/types";

/**
 * "Consultar CNPJ": validates the CNPJ, asks `/v1/geo/cnpj/:cnpj` and hands
 * the result to `onFound` (each form decides what to fill), then shows `success`.
 */
export function CnpjLookupButton({
	onFound,
	success,
}: {
	onFound: (result: CnpjLookup) => void;
	success: string;
}) {
	const t = useTranslations("Stores.shared.cnpj");
	const form = useFormContext<{ cnpj: string }>();
	const lookup = useCnpjLookup();
	const showError = useApiErrorToast();

	async function run() {
		const cnpj = normalizeLookupCnpj(form.getValues("cnpj"));
		if (cnpj.kind !== "ok") {
			form.setError("cnpj", {
				message: cnpj.kind === "empty" ? t("required") : t("incomplete"),
			});
			return;
		}
		try {
			const result = await lookup.mutateAsync(cnpj.value);
			form.clearErrors("cnpj");
			onFound(result);
			toast.success(success);
		} catch (error) {
			if (error instanceof ApiError && error.status === 404) {
				form.setError("cnpj", { message: t("notFound") });
				return;
			}
			if (error instanceof ApiError && error.status === 400) {
				form.setError("cnpj", {
					message: error.errors[0]?.message ?? t("incomplete"),
				});
				return;
			}
			if (error instanceof ApiError && error.status >= 500) {
				toast.error(t("unavailable"));
				return;
			}
			showError(error);
		}
	}

	return (
		<Button
			type="button"
			variant="secondary"
			className="shrink-0"
			disabled={lookup.isPending}
			onClick={() => void run()}
		>
			{lookup.isPending ? <Spinner /> : <FileSearch />}
			<span className="hidden sm:inline">
				{lookup.isPending ? t("searching") : t("search")}
			</span>
			<span className="sm:hidden">
				{lookup.isPending ? t("searching") : t("searchShort")}
			</span>
		</Button>
	);
}
