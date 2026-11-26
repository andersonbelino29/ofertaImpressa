"use client";

import { Button } from "@offer-hub/ui/components/button";
import { Input } from "@offer-hub/ui/components/input";
import { cn } from "@offer-hub/ui/lib/utils";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ComponentProps, useState } from "react";

/** Password field with a show/hide button. */
export function PasswordInput({
	className,
	...props
}: Omit<ComponentProps<typeof Input>, "type">) {
	const t = useTranslations("Auth.fields");
	const [visible, setVisible] = useState(false);
	return (
		<div className="relative">
			<Input
				type={visible ? "text" : "password"}
				className={cn("h-11 bg-background pr-11", className)}
				{...props}
			/>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label={visible ? t("hidePassword") : t("showPassword")}
				aria-pressed={visible}
				className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
				onClick={() => setVisible((value) => !value)}
			>
				{visible ? <EyeOff /> : <Eye />}
			</Button>
		</div>
	);
}
