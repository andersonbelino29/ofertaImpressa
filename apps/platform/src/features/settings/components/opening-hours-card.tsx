"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Checkbox } from "@offer-hub/ui/components/checkbox";
import { Input } from "@offer-hub/ui/components/input";
import { Skeleton } from "@offer-hub/ui/components/skeleton";
import { cn } from "@offer-hub/ui/lib/utils";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useApiErrorToast } from "@/lib/api/use-api-error-toast";
import { useSaveOpeningHours, useStoreHours } from "../api/hooks";
import {
	invalidOpeningDays,
	normalizeOpeningHours,
	type OpeningHoursDay,
	updateDay,
	WEEKDAY_KEYS,
} from "../model/opening-hours";
import { SettingsCard } from "./settings-card";

/** "Horário de funcionamento" of the reference store (does not block printing). */
export function OpeningHoursCard({
	storeId,
	canEdit,
}: {
	storeId: string | null;
	canEdit: boolean;
}) {
	const t = useTranslations("Settings.hours");
	const hours = useStoreHours(storeId);

	return (
		<SettingsCard
			icon={Clock}
			title={t("title")}
			description={t("description")}
		>
			{!storeId ? (
				<p className="rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
					{t("noStore")}
				</p>
			) : hours.isPending ? (
				<div className="space-y-2">
					{WEEKDAY_KEYS.map((key) => (
						<Skeleton key={key} className="h-9 w-full" />
					))}
				</div>
			) : hours.isError ? (
				<div className="space-y-3 text-sm">
					<p className="text-muted-foreground">{t("loadError")}</p>
					<Button
						variant="outline"
						size="sm"
						onClick={() => void hours.refetch()}
					>
						{t("retry")}
					</Button>
				</div>
			) : (
				<HoursEditor
					key={storeId}
					storeId={storeId}
					initial={normalizeOpeningHours(hours.data)}
					canEdit={canEdit}
				/>
			)}
		</SettingsCard>
	);
}

function HoursEditor({
	storeId,
	initial,
	canEdit,
}: {
	storeId: string;
	initial: OpeningHoursDay[];
	canEdit: boolean;
}) {
	const t = useTranslations("Settings.hours");
	const save = useSaveOpeningHours();
	const apiError = useApiErrorToast();
	const [days, setDays] = useState(initial);
	const [showErrors, setShowErrors] = useState(false);
	const invalid = invalidOpeningDays(days);

	async function onSave() {
		if (invalid.length > 0) {
			setShowErrors(true);
			return;
		}
		try {
			await save.mutateAsync({ storeId, openingHours: days });
		} catch (error) {
			apiError(error);
			return;
		}
		setShowErrors(false);
		toast.success(t("saved"));
	}

	return (
		<div className="flex flex-1 flex-col gap-4">
			<ul className="space-y-1.5">
				{days.map((day) => {
					const label = t(`weekdays.${WEEKDAY_KEYS[day.weekday]}`);
					const wrong = showErrors && invalid.includes(day.weekday);
					return (
						<li
							key={day.weekday}
							className={cn(
								"grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-lg px-2 py-1.5",
								wrong && "bg-destructive/10",
							)}
						>
							<div className="flex min-w-0 items-center gap-2 text-sm">
								<Checkbox
									checked={day.open}
									disabled={!canEdit}
									onCheckedChange={(checked) =>
										setDays((current) =>
											updateDay(current, day.weekday, {
												open: checked === true,
											}),
										)
									}
									id={`open-${day.weekday}`}
									aria-label={t("openOn", { day: label })}
								/>
								<label
									htmlFor={`open-${day.weekday}`}
									className={cn(
										"truncate",
										!day.open && "text-muted-foreground",
									)}
								>
									{label}
								</label>
							</div>
							<Input
								type="time"
								value={day.from}
								disabled={!canEdit || !day.open}
								aria-label={t("fromOn", { day: label })}
								aria-invalid={wrong || undefined}
								className="h-8 w-[6.5rem] px-2"
								onChange={(event) =>
									setDays((current) =>
										updateDay(current, day.weekday, {
											from: event.target.value,
										}),
									)
								}
							/>
							<Input
								type="time"
								value={day.to}
								disabled={!canEdit || !day.open}
								aria-label={t("toOn", { day: label })}
								aria-invalid={wrong || undefined}
								className="h-8 w-[6.5rem] px-2"
								onChange={(event) =>
									setDays((current) =>
										updateDay(current, day.weekday, { to: event.target.value }),
									)
								}
							/>
						</li>
					);
				})}
			</ul>
			{showErrors && invalid.length > 0 ? (
				<p role="alert" className="font-medium text-destructive text-sm">
					{t("invalid")}
				</p>
			) : null}
			{canEdit ? (
				<Button
					type="button"
					className="mt-auto self-end"
					disabled={save.isPending}
					onClick={() => void onSave()}
				>
					{save.isPending ? t("saving") : t("save")}
				</Button>
			) : null}
		</div>
	);
}
