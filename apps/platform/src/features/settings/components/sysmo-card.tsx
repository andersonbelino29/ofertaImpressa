"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { Label } from "@offer-hub/ui/components/label";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { Switch } from "@offer-hub/ui/components/switch";
import { ArrowRight, DatabaseZap, PlugZap, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toast } from "sonner";
import { useStoreOptions } from "@/features/shell/stores/use-store-options";
import { Link } from "@/i18n/navigation";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import {
	useErpConnection,
	useSaveErpConnection,
	useTestErpConnection,
} from "../api/hooks";
import {
	type ErpConnection,
	type SysmoFormValues,
	sysmoFormFrom,
	sysmoFormToBody,
	sysmoPill,
	sysmoServerErrors,
	validateSysmoForm,
} from "../model/sysmo-form";
import { SettingsCard, StatusPill } from "./settings-card";

const PILL_TONE = {
	connected: "success",
	disabled: "muted",
	pending: "warning",
	loading: "muted",
} as const;

/** Sysmo HubIntegrações: URL, user, password, partner key and store ↔ company codes. */
export function SysmoCard({ canEdit }: { canEdit: boolean }) {
	const t = useTranslations("Settings.integrations.sysmo");
	const connection = useErpConnection(canEdit);
	const pill = sysmoPill(connection.data, canEdit && connection.isPending);

	return (
		<SettingsCard
			icon={DatabaseZap}
			title={t("title")}
			badge={
				canEdit && !connection.isError ? (
					<StatusPill tone={PILL_TONE[pill]}>{t(`pill.${pill}`)}</StatusPill>
				) : null
			}
			description={t("description")}
			className="@3xl/main:col-span-2 @6xl/main:col-span-3"
		>
			{!canEdit ? (
				<p className="text-muted-foreground text-sm">{t("forbidden")}</p>
			) : connection.isPending ? (
				<div className="space-y-3">
					{[0, 1, 2].map((row) => (
						<Skeleton key={row} className="h-9 w-full" />
					))}
				</div>
			) : connection.isError ? (
				<p role="alert" className="font-medium text-destructive text-sm">
					{t("loadError")}
				</p>
			) : (
				<SysmoForm
					key={connection.data?.updatedAt ?? "new"}
					connection={connection.data}
				/>
			)}
		</SettingsCard>
	);
}

function SysmoForm({ connection }: { connection: ErpConnection | null }) {
	const t = useTranslations("Settings.integrations.sysmo");
	const id = useId();
	const stores = useStoreOptions();
	const save = useSaveErpConnection();
	const test = useTestErpConnection();
	const showError = useApiErrorToast();
	const [values, setValues] = useState<SysmoFormValues>(() =>
		sysmoFormFrom(connection),
	);
	const [touched, setTouched] = useState<Set<string>>(new Set());
	const [attempted, setAttempted] = useState(false);
	const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
	const hasPassword = connection?.hasPassword ?? false;
	const errors = { ...validateSysmoForm(values, hasPassword), ...serverErrors };
	const errorOf = (field: string) =>
		attempted || touched.has(field) || field in serverErrors
			? errors[field]
			: undefined;
	const touch = (field: string) =>
		setTouched((current) => new Set(current).add(field));
	const update = (patch: Partial<SysmoFormValues>) => {
		setValues((current) => ({ ...current, ...patch }));
		setServerErrors({});
	};

	const onFail = (error: unknown) => {
		setServerErrors(sysmoServerErrors(error, values));
		showError(error);
	};

	const checkFields = (fields: string[]) => {
		setAttempted(true);
		return !fields.some((field) =>
			Object.keys(errors).some(
				(key) => key === field || key.startsWith(`${field}.`),
			),
		);
	};

	const onTest = () => {
		if (!checkFields(["baseUrl", "username", "password", "partnerKey"])) return;
		test.mutate(sysmoFormToBody(values), {
			onSuccess: (result) => toast.success(result.message),
			onError: onFail,
		});
	};

	const onSave = () => {
		if (Object.keys(errors).length > 0) {
			setAttempted(true);
			return;
		}
		save.mutate(sysmoFormToBody(values), {
			onSuccess: () => toast.success(t("saved")),
			onError: onFail,
		});
	};

	const text = (
		field: "baseUrl" | "username" | "password" | "partnerKey",
		options: { type?: string; hint?: string; placeholder?: string } = {},
	) => {
		const error = errorOf(field);
		const inputId = `${id}-${field}`;
		return (
			<div className="grid gap-1.5">
				<Label htmlFor={inputId}>{t(field)}</Label>
				<Input
					id={inputId}
					type={options.type ?? "text"}
					autoComplete={field === "password" ? "new-password" : "off"}
					value={values[field]}
					placeholder={options.placeholder}
					aria-invalid={error ? true : undefined}
					aria-describedby={`${inputId}-hint`}
					onChange={(event) => update({ [field]: event.target.value })}
					onBlur={() => touch(field)}
				/>
				<p
					id={`${inputId}-hint`}
					className={
						error ? "text-destructive text-xs" : "text-muted-foreground text-xs"
					}
				>
					{error ?? options.hint}
				</p>
			</div>
		);
	};

	const storeList = stores.data ?? [];

	return (
		<div className="flex min-w-0 flex-col gap-5">
			<div className="grid @3xl/main:grid-cols-2 gap-4">
				<div className="@3xl/main:col-span-2">
					{text("baseUrl", { hint: t("baseUrlHint"), placeholder: "https://" })}
				</div>
				{text("username")}
				{text("password", {
					type: "password",
					hint: hasPassword ? t("passwordSaved") : undefined,
				})}
				{text("partnerKey", { hint: t("partnerKeyHint") })}
				<div className="flex items-center gap-3 self-center">
					<Switch
						id={`${id}-enabled`}
						checked={values.enabled}
						onCheckedChange={(enabled) => update({ enabled })}
					/>
					<Label htmlFor={`${id}-enabled`}>{t("enabled")}</Label>
				</div>
			</div>

			<div className="flex flex-col gap-3">
				<div>
					<h3 className="font-medium text-sm">{t("storesTitle")}</h3>
					<p className="text-muted-foreground text-xs">{t("storesHint")}</p>
				</div>
				{stores.isPending ? (
					<Skeleton className="h-9 w-full" />
				) : storeList.length === 0 ? (
					<p className="text-muted-foreground text-sm">{t("noStores")}</p>
				) : (
					<ul className="grid @3xl/main:grid-cols-2 @6xl/main:grid-cols-3 gap-2">
						{storeList.map((store) => {
							const field = `codes.${store.id}`;
							const error = errorOf(field);
							const inputId = `${id}-code-${store.id}`;
							return (
								<li
									key={store.id}
									className="flex min-w-0 flex-col gap-1 rounded-lg p-3 ring-1 ring-foreground/10"
								>
									<div className="flex min-w-0 items-center justify-between gap-3">
										<span className="truncate font-medium text-sm">
											{store.name}
										</span>
										<Input
											id={inputId}
											className="w-28"
											inputMode="numeric"
											aria-label={t("storeCode", { name: store.name })}
											aria-invalid={error ? true : undefined}
											value={values.codes[store.id] ?? ""}
											onChange={(event) =>
												update({
													codes: {
														...values.codes,
														[store.id]: event.target.value,
													},
												})
											}
											onBlur={() => touch(field)}
										/>
									</div>
									{error ? (
										<p className="text-destructive text-xs">{error}</p>
									) : null}
								</li>
							);
						})}
					</ul>
				)}
			</div>

			<div className="flex flex-wrap gap-2">
				<Button onClick={onSave} disabled={save.isPending}>
					<Save data-icon="inline-start" />
					{save.isPending ? t("saving") : t("save")}
				</Button>
				<Button variant="outline" onClick={onTest} disabled={test.isPending}>
					<PlugZap data-icon="inline-start" />
					{test.isPending ? t("testing") : t("test")}
				</Button>
				{connection ? (
					<Button asChild variant="ghost">
						<Link href="/promotions/import-sysmo">
							{t("import")}
							<ArrowRight data-icon="inline-end" />
						</Link>
					</Button>
				) : null}
			</div>
		</div>
	);
}
