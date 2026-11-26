"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@offer-hub/ui/components/dropdown-menu";
import { LanguagesIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { type AppLocale, locales } from "@/i18n/routing";

export function AuthLanguageSwitcher() {
	const t = useTranslations("Auth.language");
	const locale = useLocale() as AppLocale;
	const router = useRouter();
	const pathname = usePathname();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					className="rounded-full text-muted-foreground hover:text-foreground"
					aria-label={t("label")}
				>
					<LanguagesIcon className="size-4" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="min-w-36">
				<DropdownMenuRadioGroup
					value={locale}
					onValueChange={(value) => {
						router.replace(pathname, { locale: value as AppLocale });
					}}
				>
					{locales.map((code) => (
						<DropdownMenuRadioItem key={code} value={code}>
							{t(code)}
						</DropdownMenuRadioItem>
					))}
				</DropdownMenuRadioGroup>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
