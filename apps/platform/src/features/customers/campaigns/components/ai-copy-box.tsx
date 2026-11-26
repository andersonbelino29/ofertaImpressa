"use client";

import { Alert, AlertDescription } from "@offer-hub/ui/components/alert";
import { Button } from "@offer-hub/ui/components/button";
import { Label } from "@offer-hub/ui/components/label";
import { Textarea } from "@offer-hub/ui/components/textarea";
import { AlertCircle, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useCampaignCopy } from "../api/hooks";
import { CONTEXT_MAX } from "../model/labels";
import { aiErrorMessage } from "../model/problem";

/** "Fazer campanha com IA": context → copy that fills the message. */
export function AiCopyBox({
	onGenerated,
	disabled,
}: {
	onGenerated: (body: string) => void;
	disabled?: boolean;
}) {
	const t = useTranslations("MessageCampaigns.ai");
	const copy = useCampaignCopy();
	const id = useId();
	const [context, setContext] = useState("");
	const [error, setError] = useState<string | null>(null);
	const tooLong = context.length > CONTEXT_MAX;

	const generate = async () => {
		setError(null);
		try {
			const result = await copy.mutateAsync(context.trim());
			onGenerated(result.body);
		} catch (failure) {
			setError(aiErrorMessage(failure, t("fallbackError")));
		}
	};

	return (
		<section className="min-w-0 rounded-xl bg-primary/5 p-4 ring-1 ring-primary/15 sm:p-5">
			<div className="mb-3 flex items-start gap-3">
				<span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<Sparkles className="size-4" />
				</span>
				<div className="min-w-0">
					<h2 className="font-heading font-semibold text-sm uppercase tracking-wide">
						{t("title")}
					</h2>
					<p className="text-muted-foreground text-sm">{t("description")}</p>
				</div>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor={id}>{t("context")}</Label>
				<Textarea
					id={id}
					rows={3}
					value={context}
					maxLength={CONTEXT_MAX}
					placeholder={t("contextPlaceholder")}
					aria-invalid={tooLong ? true : undefined}
					className="min-h-20 bg-background"
					onChange={(event) => setContext(event.target.value)}
				/>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="text-muted-foreground text-xs tabular-nums">
						{context.length}/{CONTEXT_MAX}
					</span>
					<Button
						type="button"
						variant="secondary"
						disabled={
							disabled || copy.isPending || context.trim() === "" || tooLong
						}
						onClick={() => void generate()}
					>
						<Sparkles data-icon="inline-start" />
						{copy.isPending ? t("generating") : t("generate")}
					</Button>
				</div>
				{error ? (
					<Alert variant="destructive">
						<AlertCircle />
						<AlertDescription>{error}</AlertDescription>
					</Alert>
				) : null}
			</div>
		</section>
	);
}
