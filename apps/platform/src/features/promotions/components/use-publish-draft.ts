"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { usePublishPromotion } from "../api/hooks";
import { type Draft, toItemInputs } from "../model/draft";
import { fieldErrorsOf } from "../model/problem";
import type { PromotionSource } from "../model/types";

/** Publishes an editor draft; field errors go back to the editor. */
export function usePublishDraft(source: PromotionSource, onDone: () => void) {
	const t = useTranslations("Promotions.editor");
	const showError = useApiErrorToast();
	const publish = usePublishPromotion();
	const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
	return {
		pending: publish.isPending,
		serverErrors,
		submit: (draft: Draft) => {
			setServerErrors({});
			publish.mutate(
				{
					storeIds: draft.storeIds,
					name: draft.name.trim(),
					startsOn: draft.startsOn,
					endsOn: draft.endsOn,
					source,
					items: toItemInputs(draft.items),
				},
				{
					onSuccess: (result) => {
						toast.success(t("published", { count: result.promotions.length }));
						onDone();
					},
					onError: (error) => {
						setServerErrors(fieldErrorsOf(error));
						showError(error);
					},
				},
			);
		},
	};
}
