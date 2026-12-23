"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@offer-hub/ui/components/button";
import { ConfirmDialog } from "@offer-hub/ui/components/confirm-dialog";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@offer-hub/ui/components/form";
import { FormSectionTitle } from "@offer-hub/ui/components/form-section";
import { Input } from "@offer-hub/ui/components/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@offer-hub/ui/components/select";
import { Textarea } from "@offer-hub/ui/components/textarea";
import { cn } from "@offer-hub/ui/lib/utils";
import { CalendarClock, ListChecks, Save, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { DiscardDialog } from "@/features/shell/forms/discard-dialog";
import { Panel, Required } from "@/features/shell/forms/panel";
import { useFormGuards } from "@/features/shell/forms/use-form-guards";
import { StoreSelect } from "@/features/shell/stores/store-select";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import {
	useWhatsappStatus,
	useWhatsappTemplates,
} from "@/features/shell/whatsapp/api/hooks";
import {
	approvedTemplates,
	isWhatsappConnected,
} from "@/features/shell/whatsapp/model/whatsapp";
import { ApiError } from "@/lib/api/api-error";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useContactListOptions,
	useSaveCampaign,
	useScheduleCampaign,
	useSendCampaign,
} from "../api/hooks";
import {
	ALL_CONTACTS,
	type CampaignFormValues,
	campaignFormSchema,
	NO_TEMPLATE,
	scheduledAtOf,
	toCampaignInput,
} from "../model/campaign-form";
import { formatDateTime, isFutureInput } from "../model/format";
import { BODY_MAX } from "../model/labels";
import { campaignFieldErrors } from "../model/problem";
import type { MessageCampaign } from "../model/types";
import { AiCopyBox } from "./ai-copy-box";
import { WhatsappPreview } from "./whatsapp-preview";

type Intent = "draft" | "schedule" | "send";

/** Nova campanha / editar: público, IA, mensagem com prévia, agendar ou enviar. */
export function CampaignForm({
	defaultValues,
	campaign,
	onDone,
	onCancel,
}: {
	defaultValues: CampaignFormValues;
	campaign?: MessageCampaign;
	onDone: (campaign: MessageCampaign) => void;
	onCancel: () => void;
}) {
	const t = useTranslations("MessageCampaigns");
	const showError = useApiErrorToast();
	const save = useSaveCampaign();
	const schedule = useScheduleCampaign();
	const send = useSendCampaign();
	const stores = useStoreOptions();
	const lists = useContactListOptions();
	const whatsapp = useWhatsappStatus();
	const connected = isWhatsappConnected(whatsapp.data);
	const templates = useWhatsappTemplates(connected);
	const approved = approvedTemplates(templates.data);
	const savedId = useRef<string | undefined>(campaign?.id);
	const [confirmSend, setConfirmSend] = useState(false);
	const [discard, setDiscard] = useState(false);
	const schema = useMemo(
		() =>
			campaignFormSchema({
				required: t("form.validation.required"),
				nameMax: t("form.validation.nameMax"),
				bodyMax: t("form.validation.bodyMax"),
			}),
		[t],
	);
	const form = useForm<CampaignFormValues>({
		resolver: zodResolver(schema),
		defaultValues,
		mode: "onTouched",
	});
	const [body, storeId] = useWatch({
		control: form.control,
		name: ["body", "storeId"],
	});
	const storeName = stores.data?.find((store) => store.id === storeId)?.name;
	const pending = save.isPending || schedule.isPending || send.isPending;

	const persist = async (values: CampaignFormValues) => {
		const saved = await save.mutateAsync({
			id: savedId.current,
			input: toCampaignInput(values),
		});
		savedId.current = saved.id;
		return saved;
	};

	const run = async (intent: Intent, values: CampaignFormValues) => {
		try {
			let saved = await persist(values);
			if (intent === "schedule") {
				saved = await schedule.mutateAsync({
					id: saved.id,
					scheduledAt: scheduledAtOf(values) ?? "",
				});
				toast.success(
					t("toasts.scheduled", {
						date: formatDateTime(saved.scheduledAt ?? ""),
					}),
				);
			} else if (intent === "send") {
				saved = await send.mutateAsync(saved.id);
				toast.success(t("toasts.sent", { count: saved.recipientsCount }));
			} else {
				toast.success(t("toasts.saved"));
			}
			form.reset(values);
			onDone(saved);
		} catch (error) {
			if (error instanceof ApiError) {
				const fields = campaignFieldErrors(error);
				for (const field of fields)
					form.setError(
						field.name,
						{ type: "server", message: field.message },
						{ shouldFocus: true },
					);
				if (fields.length > 0) return;
			}
			showError(error);
		}
	};

	const submit = (intent: Intent) =>
		form.handleSubmit(async (values) => {
			if (intent === "schedule") {
				if (!scheduledAtOf(values)) {
					form.setError("scheduledAt", {
						type: "required",
						message: t("form.validation.scheduleRequired"),
					});
					toast.error(t("toasts.scheduleRequired"));
					return;
				}
				if (!isFutureInput(values.scheduledAt)) {
					form.setError("scheduledAt", {
						type: "past",
						message: t("form.validation.schedulePast"),
					});
					return;
				}
			}
			if (intent === "send") {
				setConfirmSend(true);
				return;
			}
			await run(intent, values);
		});

	useFormGuards({
		dirty: form.formState.isDirty,
		onSave: () => void submit("draft")(),
	});

	const listOptions = lists.data ?? [];

	return (
		<Form {...form}>
			<form
				noValidate
				className="grid min-w-0 @5xl/main:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] gap-6"
				onSubmit={(event) => {
					event.preventDefault();
					void submit("send")();
				}}
			>
				<div className="flex min-w-0 flex-col gap-6">
					<Panel>
						<FormSectionTitle title={t("form.audienceTitle")} />
						<div className="grid @3xl/main:grid-cols-2 gap-4">
							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem className="@3xl/main:col-span-2">
										<FormLabel>
											{t("form.name")} <Required />
										</FormLabel>
										<FormControl>
											<Input
												placeholder={t("form.namePlaceholder")}
												maxLength={120}
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="storeId"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("form.store")}</FormLabel>
										<StoreSelect
											value={field.value}
											onChange={field.onChange}
											label={t("form.store")}
											className="sm:w-full"
										/>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="listId"
								render={({ field }) => (
									<FormItem>
										<FormLabel>{t("form.list")}</FormLabel>
										<Select value={field.value} onValueChange={field.onChange}>
											<FormControl>
												<SelectTrigger
													className="h-9 w-full min-w-0"
													onBlur={field.onBlur}
												>
													<ListChecks className="text-muted-foreground" />
													<SelectValue />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												<SelectItem value={ALL_CONTACTS}>
													{t("form.allContacts")}
												</SelectItem>
												{listOptions.map((option) => (
													<SelectItem key={option.id} value={option.id}>
														{t("form.listOption", {
															name: option.name,
															count: option.memberCount,
														})}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										<FormMessage />
									</FormItem>
								)}
							/>
							<p className="@3xl/main:col-span-2 text-muted-foreground text-xs">
								{t("form.audienceHint")}
							</p>
						</div>
					</Panel>

					<AiCopyBox
						disabled={pending}
						onGenerated={(generated) => {
							form.setValue("body", generated.slice(0, BODY_MAX), {
								shouldDirty: true,
								shouldValidate: true,
							});
							form.setValue("aiGenerated", true, { shouldDirty: true });
							toast.success(t("toasts.copyReady"));
						}}
					/>

					<Panel>
						<FormSectionTitle title={t("form.messageTitle")} />
						<div className="flex flex-col gap-4">
							<FormField
								control={form.control}
								name="body"
								render={({ field }) => (
									<FormItem>
										<div className="flex items-center justify-between gap-2">
											<FormLabel>
												{t("form.body")} <Required />
											</FormLabel>
											<span
												className={cn(
													"text-xs tabular-nums",
													field.value.length > BODY_MAX
														? "text-destructive"
														: "text-muted-foreground",
												)}
											>
												{t("form.counter", {
													count: field.value.length,
													max: BODY_MAX,
												})}
											</span>
										</div>
										<FormControl>
											<Textarea
												rows={7}
												className="min-h-40"
												placeholder={t("form.bodyPlaceholder")}
												{...field}
											/>
										</FormControl>
										<FormDescription>{t("form.bodyHint")}</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>
							{connected ? (
								<FormField
									control={form.control}
									name="templateId"
									render={({ field }) => (
										<FormItem>
											<FormLabel>{t("form.template")}</FormLabel>
											<Select
												value={field.value}
												onValueChange={field.onChange}
											>
												<FormControl>
													<SelectTrigger
														className="h-9 w-full min-w-0"
														onBlur={field.onBlur}
													>
														<SelectValue />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													<SelectItem value={NO_TEMPLATE}>
														{t("form.templateNone")}
													</SelectItem>
													{approved.map((template) => (
														<SelectItem key={template.id} value={template.id}>
															{template.name}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<FormDescription>
												{t("form.templateHint")}
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
							) : null}
							<FormField
								control={form.control}
								name="scheduledAt"
								render={({ field }) => (
									<FormItem className="max-w-xs">
										<FormLabel>{t("form.scheduledAt")}</FormLabel>
										<FormControl>
											<Input type="datetime-local" {...field} />
										</FormControl>
										<FormDescription>
											{t("form.scheduledAtHint")}
										</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>
					</Panel>
				</div>

				<aside className="@5xl/main:sticky @5xl/main:top-20 flex min-w-0 flex-col gap-4 @5xl/main:self-start">
					<WhatsappPreview body={body} storeName={storeName} />
				</aside>

				<div className="@5xl/main:col-span-2 flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
					<Button
						type="button"
						variant="ghost"
						disabled={pending}
						onClick={() =>
							form.formState.isDirty ? setDiscard(true) : onCancel()
						}
					>
						{t("form.cancel")}
					</Button>
					<Button
						type="button"
						variant="outline"
						disabled={pending}
						onClick={() => void submit("draft")()}
					>
						<Save data-icon="inline-start" />
						{t("form.saveDraft")}
					</Button>
					<Button
						type="button"
						variant="secondary"
						disabled={pending}
						onClick={() => void submit("schedule")()}
					>
						<CalendarClock data-icon="inline-start" />
						{t("form.schedule")}
					</Button>
					<Button type="submit" disabled={pending}>
						<Send data-icon="inline-start" />
						{pending ? t("form.saving") : t("form.send")}
					</Button>
				</div>
			</form>
			<ConfirmDialog
				open={confirmSend}
				onOpenChange={setConfirmSend}
				title={t("confirmSend.title")}
				description={t("confirmSend.description", {
					name: form.getValues("name"),
				})}
				confirmLabel={t("confirmSend.confirm")}
				cancelLabel={t("confirmSend.cancel")}
				pending={pending}
				onConfirm={() => {
					setConfirmSend(false);
					void run("send", form.getValues());
				}}
			/>
			<DiscardDialog
				open={discard}
				onOpenChange={setDiscard}
				onConfirm={() => {
					setDiscard(false);
					onCancel();
				}}
			/>
		</Form>
	);
}
