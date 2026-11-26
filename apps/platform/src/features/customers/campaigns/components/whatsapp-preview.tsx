"use client";

import { cn } from "@offer-hub/ui/lib/utils";
import { CheckCheck, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import { parseWhatsappLine, previewText } from "../model/format";

/** The message as a WhatsApp bubble: `*bold*`, `_italic_`, `~strike~`, line breaks. */
export function WhatsappBubble({
	body,
	time,
	className,
}: {
	body: string;
	time?: string;
	className?: string;
}) {
	const lines = body.split("\n").map((line, position) => ({
		id: `line-${position}`,
		first: position === 0,
		segments: parseWhatsappLine(line).map((segment, order) => ({
			...segment,
			id: `segment-${order}`,
		})),
	}));
	return (
		<div
			className={cn(
				"relative ml-auto w-fit max-w-[min(100%,26rem)] rounded-2xl rounded-tr-sm bg-primary/12 px-3.5 pt-2 pb-1.5 text-sm shadow-sm ring-1 ring-primary/15",
				className,
			)}
		>
			<p className="whitespace-pre-wrap break-words leading-relaxed">
				{lines.map((line) => (
					<Fragment key={line.id}>
						{line.first ? null : "\n"}
						{line.segments.map((segment) => (
							<span
								key={segment.id}
								className={cn(
									segment.bold && "font-semibold",
									segment.italic && "italic",
									segment.strike && "line-through",
									segment.placeholder &&
										"rounded bg-primary/15 px-1 font-medium text-primary",
								)}
							>
								{segment.text}
							</span>
						))}
					</Fragment>
				))}
			</p>
			<span className="mt-0.5 flex items-center justify-end gap-1 text-[11px] text-muted-foreground">
				{time}
				<CheckCheck className="size-3.5 text-primary" aria-hidden />
			</span>
		</div>
	);
}

/** "Prévia no WhatsApp" with example values in place of `[NOME]`/`[LOJA]`. */
export function WhatsappPreview({
	body,
	storeName,
	className,
}: {
	body: string;
	storeName?: string;
	className?: string;
}) {
	const t = useTranslations("MessageCampaigns.preview");
	const name = t("exampleName");
	const store = storeName || t("exampleStore");
	const text = previewText(body.trim(), { name, storeName: store });
	return (
		<section
			aria-label={t("title")}
			className={cn(
				"flex min-w-0 flex-col overflow-hidden rounded-xl bg-card shadow-sm ring-1 ring-foreground/10",
				className,
			)}
		>
			<header className="flex items-center gap-2 border-b bg-muted/40 px-4 py-3">
				<span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary">
					<MessageCircle className="size-4" />
				</span>
				<div className="min-w-0">
					<p className="font-medium text-sm">{t("title")}</p>
					<p className="truncate text-muted-foreground text-xs">
						{t("note", { name, store })}
					</p>
				</div>
			</header>
			<div className="flex min-h-40 flex-1 flex-col justify-end bg-[radial-gradient(circle_at_1px_1px,var(--color-border)_1px,transparent_0)] bg-muted/20 bg-size-[16px_16px] p-4">
				{text ? (
					<WhatsappBubble body={text} time="09:00" />
				) : (
					<p className="m-auto max-w-56 text-center text-muted-foreground text-sm">
						{t("empty")}
					</p>
				)}
			</div>
		</section>
	);
}
