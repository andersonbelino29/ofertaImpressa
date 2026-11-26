"use client";

import { Badge } from "@offer-hub/ui/components/badge";
import { Button } from "@offer-hub/ui/components/button";
import { Label } from "@offer-hub/ui/components/label";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Textarea } from "@offer-hub/ui/components/textarea";
import { cn } from "@offer-hub/ui/lib/utils";
import { Braces, Save, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useImproveWelcomeMessage,
	useSaveWelcomeMessage,
	useWelcomeMessage,
} from "../api/hooks";
import {
	insertAt,
	missingPlaceholders,
	renderWelcomePreview,
	WELCOME_MAX,
	WELCOME_PLACEHOLDERS,
} from "../model/welcome";

/**
 * Welcome message of one store (communication area): `[NOME]`/`[LOJA]`
 * placeholders, live preview, "Melhorar com IA" and save. Embedded by the
 * Contatos dialog and by Configurações › Marketing.
 */
export function WelcomeMessageEditor({ storeId }: { storeId: string }) {
	const t = useTranslations("Contacts.welcome");
	const showError = useApiErrorToast();
	const textareaId = useId();
	const textarea = useRef<HTMLTextAreaElement>(null);
	const welcome = useWelcomeMessage(storeId);
	const stores = useStoreOptions();
	const save = useSaveWelcomeMessage();
	const improve = useImproveWelcomeMessage();
	const [body, setBody] = useState("");
	const [touched, setTouched] = useState(false);
	const loaded = welcome.data?.body;

	useEffect(() => {
		if (loaded !== undefined) setBody(loaded);
	}, [loaded]);

	const storeName =
		stores.data?.find((store) => store.id === storeId)?.name ?? "Loja";
	const trimmed = body.trim();
	const error = !trimmed
		? t("required")
		: body.length > WELCOME_MAX
			? t("tooLong", { max: WELCOME_MAX })
			: null;
	const missing = missingPlaceholders(body);

	function insert(token: string) {
		const element = textarea.current;
		const next = insertAt(
			body,
			token,
			element?.selectionStart,
			element?.selectionEnd,
		);
		setBody(next.body);
		requestAnimationFrame(() => {
			element?.focus();
			element?.setSelectionRange(next.caret, next.caret);
		});
	}

	async function onImprove() {
		try {
			const result = await improve.mutateAsync(body);
			setBody(result.body);
			toast.success(t("improved"));
		} catch (cause) {
			showError(cause);
		}
	}

	async function onSave() {
		setTouched(true);
		if (error) return;
		try {
			await save.mutateAsync({ storeId, body: trimmed });
			toast.success(t("saved"), { description: t("notSent") });
		} catch (cause) {
			showError(cause);
		}
	}

	if (welcome.isPending) {
		return (
			<div className="grid gap-3" data-testid="welcome-loading">
				<Skeleton className="h-4 w-32" />
				<Skeleton className="h-28 w-full" />
				<Skeleton className="h-16 w-full" />
			</div>
		);
	}
	if (welcome.isError) {
		return (
			<div className="flex flex-col items-start gap-2 rounded-lg bg-destructive/5 p-4 text-sm ring-1 ring-destructive/20">
				<p>{t("loadError")}</p>
				<Button
					variant="outline"
					size="sm"
					onClick={() => void welcome.refetch()}
				>
					{t("retry")}
				</Button>
			</div>
		);
	}

	return (
		<div className="grid min-w-0 gap-4">
			<div className="grid gap-2">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Label htmlFor={textareaId}>{t("message")}</Label>
					{welcome.data?.isDefault ? (
						<Badge variant="secondary">{t("default")}</Badge>
					) : null}
				</div>
				<Textarea
					id={textareaId}
					ref={textarea}
					rows={5}
					value={body}
					aria-invalid={touched && error ? true : undefined}
					onChange={(event) => setBody(event.target.value)}
					onBlur={() => setTouched(true)}
					className="min-h-28"
				/>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-1.5">
						<span className="text-muted-foreground text-xs">{t("hint")}</span>
						{WELCOME_PLACEHOLDERS.map((token) => (
							<Button
								key={token}
								type="button"
								variant="outline"
								size="xs"
								onClick={() => insert(token)}
								aria-label={t("insert", { token })}
							>
								<Braces data-icon="inline-start" />
								{token}
							</Button>
						))}
					</div>
					<span
						className={cn(
							"text-muted-foreground text-xs tabular-nums",
							body.length > WELCOME_MAX && "text-destructive",
						)}
					>
						{t("counter", { count: body.length, max: WELCOME_MAX })}
					</span>
				</div>
				{touched && error ? (
					<p className="text-destructive text-sm">{error}</p>
				) : missing.length > 0 && trimmed ? (
					<p className="text-muted-foreground text-xs">
						{t("missing", { tokens: missing.join(", ") })}
					</p>
				) : null}
			</div>

			<div className="grid gap-2 rounded-xl bg-muted/40 p-3 ring-1 ring-foreground/5">
				<div className="flex items-center justify-between gap-2">
					<span className="font-medium text-xs">{t("preview")}</span>
					<span className="text-muted-foreground text-xs">
						{t("previewHint")}
					</span>
				</div>
				<p
					data-testid="welcome-preview"
					className="max-w-[90%] justify-self-end whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary/15 px-3.5 py-2 text-sm leading-relaxed ring-1 ring-primary/20"
				>
					{renderWelcomePreview(body, {
						name: t("sampleName"),
						store: storeName,
					}) || "…"}
				</p>
			</div>

			<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
				<Button
					type="button"
					variant="outline"
					disabled={!trimmed || improve.isPending || save.isPending}
					onClick={() => void onImprove()}
				>
					<Sparkles data-icon="inline-start" />
					{improve.isPending ? t("improving") : t("improve")}
				</Button>
				<Button
					type="button"
					disabled={save.isPending || improve.isPending}
					onClick={() => void onSave()}
				>
					<Save data-icon="inline-start" />
					{save.isPending ? t("saving") : t("save")}
				</Button>
			</div>
		</div>
	);
}
