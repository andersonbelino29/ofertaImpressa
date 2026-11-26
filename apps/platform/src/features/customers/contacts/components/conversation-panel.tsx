"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import {
	ExternalLink,
	MessageCircleMore,
	SendHorizontal,
	Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useConversation, useSendMessage } from "../api/hooks";
import { contactHref } from "../model/contact-filters";
import { formatTime, formatWhatsapp, initials } from "../model/format";
import type { Contact, ConversationMessage } from "../model/types";

/** Empty state of the right pane: no contact selected. */
export function ConversationEmpty({ className }: { className?: string }) {
	const t = useTranslations("Contacts.conversation");
	return (
		<div
			className={cn(
				"flex h-full min-h-64 flex-col items-center justify-center gap-3 p-8 text-center",
				className,
			)}
		>
			<span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
				<MessageCircleMore className="size-6" />
			</span>
			<p className="max-w-64 text-muted-foreground text-sm">{t("empty")}</p>
		</div>
	);
}

function Bubble({ message }: { message: ConversationMessage }) {
	const t = useTranslations("Contacts.conversation");
	const outbound = message.direction === "outbound";
	return (
		<li
			className={cn(
				"flex max-w-[85%] flex-col gap-1",
				outbound ? "items-end self-end" : "items-start self-start",
			)}
		>
			<div
				className={cn(
					"whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs",
					outbound
						? "rounded-br-md bg-primary/15 text-foreground ring-1 ring-primary/20"
						: "rounded-bl-md bg-card ring-1 ring-foreground/10",
				)}
			>
				{message.body}
			</div>
			<span className="flex items-center gap-1 px-1 text-[0.7rem] text-muted-foreground">
				{message.aiGenerated ? (
					<span className="inline-flex items-center gap-0.5 text-primary">
						<Sparkles className="size-3" />
						{t("ai")}
						<span aria-hidden>·</span>
					</span>
				) : null}
				{formatTime(message.createdAt)}
				<span aria-hidden>·</span>
				<span className={message.status === "failed" ? "text-destructive" : ""}>
					{t(`statuses.${message.status}`)}
				</span>
			</span>
		</li>
	);
}

/**
 * Simulated WhatsApp conversation of one contact (communication area):
 * thread with status labels and a composer that queues an outbound message.
 */
export function ConversationPanel({
	contact,
	storeName,
	canSend,
	showDetailLink = true,
	className,
}: {
	contact: Contact;
	storeName?: string;
	canSend: boolean;
	showDetailLink?: boolean;
	className?: string;
}) {
	const t = useTranslations("Contacts.conversation");
	const showError = useApiErrorToast();
	const messages = useConversation(contact.id);
	const send = useSendMessage(contact.id);
	const [text, setText] = useState("");
	const bottom = useRef<HTMLDivElement>(null);
	const count = messages.data?.length ?? 0;

	useEffect(() => {
		if (count > 0) bottom.current?.scrollIntoView({ block: "end" });
	}, [count]);

	async function onSubmit(event: FormEvent) {
		event.preventDefault();
		const body = text.trim();
		if (!body || send.isPending) return;
		try {
			await send.mutateAsync(body);
			setText("");
			toast.success(t("sent"));
		} catch (error) {
			showError(error);
		}
	}

	return (
		<section
			aria-label={t("title")}
			className={cn("flex h-full min-h-0 flex-col", className)}
		>
			<header className="flex items-center gap-3 border-b px-4 py-3">
				<span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary text-sm">
					{initials(contact.name)}
				</span>
				<div className="min-w-0 flex-1">
					<h2 className="truncate font-heading font-semibold text-lg leading-tight">
						{contact.name}
					</h2>
					<p className="truncate text-muted-foreground text-xs">
						{formatWhatsapp(contact.whatsapp)}
						{storeName ? ` · ${storeName}` : ""}
					</p>
				</div>
				{showDetailLink ? (
					<Button variant="ghost" size="icon-sm" asChild>
						<Link href={contactHref(contact.id)} aria-label={t("openDetail")}>
							<ExternalLink />
						</Link>
					</Button>
				) : null}
			</header>
			<div className="min-h-48 flex-1 overflow-y-auto bg-muted/30 px-4 py-4">
				{messages.isPending ? (
					<div
						className="flex flex-col gap-3"
						data-testid="conversation-loading"
					>
						<Skeleton className="h-10 w-2/3 self-start rounded-2xl" />
						<Skeleton className="h-10 w-1/2 self-end rounded-2xl" />
					</div>
				) : messages.isError ? (
					<div className="flex flex-col items-center gap-2 py-8 text-center text-sm">
						<p className="text-muted-foreground">{t("loadError")}</p>
						<Button
							variant="outline"
							size="sm"
							onClick={() => void messages.refetch()}
						>
							{t("retry")}
						</Button>
					</div>
				) : count === 0 ? (
					<p className="py-8 text-center text-muted-foreground text-sm">
						{t("noMessages")}
					</p>
				) : (
					<ol className="flex flex-col gap-3">
						{messages.data?.map((message) => (
							<Bubble key={message.id} message={message} />
						))}
					</ol>
				)}
				<div ref={bottom} />
			</div>
			<footer className="flex flex-col gap-2 border-t px-3 py-3">
				{canSend ? (
					<form className="flex items-center gap-2" onSubmit={onSubmit}>
						<Input
							value={text}
							onChange={(event) => setText(event.target.value)}
							placeholder={t("placeholder")}
							aria-label={t("placeholder")}
							className="h-9 flex-1"
							maxLength={4096}
						/>
						<Button
							type="submit"
							size="icon-lg"
							disabled={!text.trim() || send.isPending}
							aria-label={t("send")}
						>
							<SendHorizontal />
						</Button>
					</form>
				) : null}
				<p className="px-1 text-[0.7rem] text-muted-foreground">
					{t("simulated")}
				</p>
			</footer>
		</section>
	);
}
