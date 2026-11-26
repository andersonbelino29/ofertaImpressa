"use client";

import { Input } from "@offer-hub/ui/components/input";
import { Switch } from "@offer-hub/ui/components/switch";
import { cn } from "@offer-hub/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { isValidDay } from "../model/opening-hours";
import type { StoreFormValues } from "../model/store-form";

/** Horário de funcionamento: 7 rows Segunda…Domingo with switch + from/to. */
export function OpeningHoursEditor() {
	const t = useTranslations("Stores.form.hours");
	const weekdays = useTranslations("Stores.weekdays");
	const form = useFormContext<StoreFormValues>();
	const id = useId();
	const days = useWatch({ control: form.control, name: "openingHours" });
	const error = form.formState.errors.openingHours;
	const message =
		error?.message ?? error?.root?.message ?? (error ? t("invalid") : null);

	const set = (
		index: number,
		patch: Partial<StoreFormValues["openingHours"][number]>,
	) => {
		const next = days.map((day, i) =>
			i === index ? { ...day, ...patch } : day,
		);
		form.setValue("openingHours", next, {
			shouldDirty: true,
			shouldValidate: form.formState.isSubmitted || Boolean(error),
		});
	};

	return (
		<div className="grid gap-3">
			<p className="text-muted-foreground text-sm">{t("hint")}</p>
			<ul className="grid divide-y rounded-lg ring-1 ring-foreground/10">
				{days.map((day, index) => {
					const label = weekdays(String(day.weekday));
					const invalid = !isValidDay(day);
					return (
						<li
							key={day.weekday}
							className={cn(
								"flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5",
								invalid && "bg-destructive/5",
							)}
						>
							<div className="flex min-w-32 flex-1 items-center gap-3">
								<Switch
									id={`${id}-${day.weekday}`}
									checked={day.open}
									onCheckedChange={(open) => set(index, { open })}
									aria-label={t("openOn", { day: label })}
								/>
								<label
									htmlFor={`${id}-${day.weekday}`}
									className="font-medium text-sm"
								>
									{label}
								</label>
							</div>
							{day.open ? (
								<div className="flex items-center gap-2">
									<Input
										type="time"
										value={day.from}
										aria-label={t("from", { day: label })}
										aria-invalid={invalid || undefined}
										onChange={(event) =>
											set(index, { from: event.target.value })
										}
										className="h-8 w-28"
									/>
									<span className="text-muted-foreground text-xs">
										{t("until")}
									</span>
									<Input
										type="time"
										value={day.to}
										aria-label={t("to", { day: label })}
										aria-invalid={invalid || undefined}
										onChange={(event) => set(index, { to: event.target.value })}
										className="h-8 w-28"
									/>
								</div>
							) : (
								<span className="text-muted-foreground text-sm">
									{t("closed")}
								</span>
							)}
						</li>
					);
				})}
			</ul>
			{message ? (
				<p className="text-destructive text-sm" role="alert">
					{message}
				</p>
			) : null}
		</div>
	);
}
