"use client";

import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@offer-hub/ui/components/breadcrumb";
import { cn } from "@offer-hub/ui/lib/utils";
import { Fragment } from "react";
import { findNavTrail, type NavCrumb } from "@/config/navigation";
import { usePageCrumbs } from "@/features/shell/breadcrumb-store";
import { Link, usePathname } from "@/i18n/navigation";

/** Menu trail of the URL, plus the screen's own last crumb (e.g. a store name). */
export function useBreadcrumbTrail(items?: NavCrumb[], current?: string) {
	const pathname = usePathname();
	const base = items ?? findNavTrail(pathname);
	return current && base.at(-1)?.title !== current
		? [...base, { title: current }]
		: base;
}

export function AppBreadcrumb({
	items,
	current,
	className,
}: {
	items?: NavCrumb[];
	current?: string;
	className?: string;
}) {
	const trail = useBreadcrumbTrail(items, current);
	if (trail.length === 0) return null;
	return (
		<Breadcrumb className={className}>
			<BreadcrumbList className="flex-nowrap">
				{trail.map((crumb, index) => {
					const last = index === trail.length - 1;
					return (
						<Fragment key={`${crumb.title}-${index}`}>
							<BreadcrumbItem
								className={cn(
									"min-w-0",
									index === 0 && trail.length > 2 && "hidden lg:inline-flex",
								)}
							>
								{last ? (
									<BreadcrumbPage className="truncate font-medium">
										{crumb.title}
									</BreadcrumbPage>
								) : crumb.href ? (
									<BreadcrumbLink asChild className="truncate">
										<Link href={crumb.href as never}>{crumb.title}</Link>
									</BreadcrumbLink>
								) : (
									<span className="truncate text-muted-foreground">
										{crumb.title}
									</span>
								)}
							</BreadcrumbItem>
							{last ? null : (
								<BreadcrumbSeparator
									className={cn(
										index === 0 && trail.length > 2 && "hidden lg:inline-flex",
									)}
								/>
							)}
						</Fragment>
					);
				})}
			</BreadcrumbList>
		</Breadcrumb>
	);
}

/**
 * Header breadcrumb: the crumbs published by the screen's `PageHeader`, or the
 * menu trail. On phones only the current page is shown (compact header).
 */
export function ShellBreadcrumb() {
	const page = usePageCrumbs();
	const trail = useBreadcrumbTrail(page?.items, page?.current);
	const last = trail.at(-1);
	return (
		<>
			<AppBreadcrumb
				items={page?.items}
				current={page?.current}
				className="hidden min-w-0 sm:block"
			/>
			{last ? (
				<span className="min-w-0 truncate font-medium text-sm sm:hidden">
					{last.title}
				</span>
			) : null}
		</>
	);
}
