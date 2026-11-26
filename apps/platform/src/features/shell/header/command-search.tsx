"use client";

import { Button } from "@offer-hub/ui/components/button";
import {
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandSeparator,
} from "@offer-hub/ui/components/command";
import { Kbd } from "@offer-hub/ui/components/kbd";
import { ArrowRight, SearchIcon, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
	navigation,
	navigationActions,
	navigationGoTo,
	visibleNavigation,
} from "@/config/navigation";
import { usePermissions } from "@/features/shell/access/use-permissions";
import { useRouter } from "@/i18n/navigation";

/** ⌘K / Ctrl+K: go to any screen of the menu or start a common action. */
export function CommandSearch() {
	const t = useTranslations("Common.shell.search");
	const [open, setOpen] = useState(false);
	const router = useRouter();
	const { can } = usePermissions();
	const goTo = navigationGoTo(visibleNavigation(navigation, can));
	const actions = navigationActions.filter(
		(action) => !action.permission || can(action.permission),
	);

	useEffect(() => {
		const down = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
				event.preventDefault();
				setOpen((current) => !current);
			}
		};
		document.addEventListener("keydown", down);
		return () => document.removeEventListener("keydown", down);
	}, []);

	function go(href: string) {
		setOpen(false);
		router.push(href as never);
	}

	return (
		<>
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={() => setOpen(true)}
				aria-label={t("open")}
				className="hidden h-8 w-56 justify-start gap-2 bg-background/60 px-2.5 font-normal text-muted-foreground shadow-none md:inline-flex lg:w-72"
			>
				<SearchIcon className="size-4" />
				<span className="flex-1 truncate text-left">{t("placeholder")}</span>
				<Kbd>⌘K</Kbd>
			</Button>
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				onClick={() => setOpen(true)}
				aria-label={t("open")}
				className="md:hidden"
			>
				<SearchIcon />
			</Button>
			<CommandDialog
				open={open}
				onOpenChange={setOpen}
				title={t("title")}
				description={t("description")}
			>
				<CommandInput placeholder={t("input")} />
				<CommandList>
					<CommandEmpty>{t("empty")}</CommandEmpty>
					<CommandGroup heading={t("goTo")}>
						{goTo.map((entry) => (
							<CommandItem
								key={entry.id}
								value={`${entry.title} ${entry.section}`}
								onSelect={() => go(entry.href)}
							>
								{entry.icon ? <entry.icon /> : <ArrowRight />}
								<span>{entry.title}</span>
								<span className="ml-auto text-muted-foreground text-xs">
									{entry.section}
								</span>
							</CommandItem>
						))}
					</CommandGroup>
					{actions.length > 0 ? (
						<>
							<CommandSeparator />
							<CommandGroup heading={t("actions")}>
								{actions.map((action) => (
									<CommandItem
										key={action.title}
										value={action.title}
										onSelect={() => go(action.href)}
									>
										<Sparkles />
										<span>{action.title}</span>
									</CommandItem>
								))}
							</CommandGroup>
						</>
					) : null}
				</CommandList>
			</CommandDialog>
		</>
	);
}
