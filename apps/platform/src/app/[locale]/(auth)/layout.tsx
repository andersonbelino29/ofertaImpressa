import {
	SidebarInset,
	SidebarProvider,
} from "@offer-hub/ui/components/sidebar";
import { cookies } from "next/headers";
import type { CSSProperties, ReactNode } from "react";
import { AccountGate } from "@/features/billing/components/account-gate";
import { OrganizationGate } from "@/features/shell/company/components/organization-gate";
import { SiteHeader } from "@/features/shell/header";
import { AppSidebar } from "@/features/shell/sidebar/app-sidebar";

export default async function AuthLayout({
	children,
}: Readonly<{
	children: ReactNode;
}>) {
	const cookieStore = await cookies();
	const defaultOpen =
		cookieStore.get("sidebar_state")?.value === "true" ||
		cookieStore.get("sidebar_state") === undefined;
	return (
		<OrganizationGate>
			<AccountGate>
				<SidebarProvider
					defaultOpen={defaultOpen}
					style={
						{
							"--sidebar-width": "calc(var(--spacing) * 64)",
							"--header-height": "calc(var(--spacing) * 14)",
							"--content-padding": "calc(var(--spacing) * 6)",
							"--content-margin": "calc(var(--spacing) * 1.5)",
							"--content-full-height":
								"calc(100vh - var(--header-height) - (var(--content-padding) * 2.2) - (var(--content-margin) * 2.2))",
						} as CSSProperties
					}
				>
					<AppSidebar />
					<SidebarInset className="min-w-0 overflow-x-hidden">
						<SiteHeader />
						<div className="flex min-w-0 flex-1 flex-col">
							<div className="@container/main p-4 sm:p-(--content-padding) xl:group-data-[theme-content-layout=centered]/layout:mx-auto xl:group-data-[theme-content-layout=centered]/layout:w-full xl:group-data-[theme-content-layout=centered]/layout:max-w-7xl">
								{children}
							</div>
						</div>
					</SidebarInset>
				</SidebarProvider>
			</AccountGate>
		</OrganizationGate>
	);
}
