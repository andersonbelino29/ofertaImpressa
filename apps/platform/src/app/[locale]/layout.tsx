import { cn } from "@offer-hub/ui/lib/utils";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import "@offer-hub/ui/globals.css";
import Providers from "@/components/providers";
import { ActiveThemeProvider } from "@/features/shell/active-theme";
import { fontVariables } from "@/features/shell/lib/fonts";
import { DEFAULT_THEME } from "@/features/shell/lib/themes";
import { routing } from "@/i18n/routing";

export const metadata: Metadata = {
	title: {
		default: "Oferta Impressa",
		template: "%s · Oferta Impressa",
	},
	description: "Ofertas do dia no Totem, contatos e conversão das suas lojas.",
};

export function generateStaticParams() {
	return routing.locales.map((locale) => ({ locale }));
}

type LocaleLayoutProps = Readonly<{
	children: React.ReactNode;
	params: Promise<{ locale: string }>;
}>;

export default async function LocaleLayout({
	children,
	params,
}: LocaleLayoutProps) {
	const { locale } = await params;
	if (!hasLocale(routing.locales, locale)) {
		notFound();
	}

	const messages = await getMessages();
	const cookieStore = await cookies();
	const themeSettings = {
		preset: cookieStore.get("theme_preset")?.value ?? DEFAULT_THEME.preset,
		color: cookieStore.get("theme_color")?.value ?? DEFAULT_THEME.color,
		chartPreset:
			cookieStore.get("theme_chart_preset")?.value ?? DEFAULT_THEME.chartPreset,
		scale: cookieStore.get("theme_scale")?.value ?? DEFAULT_THEME.scale,
		radius: cookieStore.get("theme_radius")?.value ?? DEFAULT_THEME.radius,
		contentLayout:
			cookieStore.get("theme_content_layout")?.value ??
			DEFAULT_THEME.contentLayout,
		sidebarVariant:
			cookieStore.get("theme_sidebar_variant")?.value ??
			DEFAULT_THEME.sidebarVariant,
		sidebarCollapsible:
			cookieStore.get("theme_sidebar_collapsible")?.value ??
			DEFAULT_THEME.sidebarCollapsible,
		font: cookieStore.get("theme_font")?.value ?? DEFAULT_THEME.font,
		displayFont:
			cookieStore.get("theme_display_font")?.value ?? DEFAULT_THEME.displayFont,
	};
	const bodyAttributes = Object.fromEntries(
		Object.entries(themeSettings)
			.filter(([, value]) => value)
			.map(([key, value]) => [
				`data-theme-${key.replace(/([A-Z])/g, "-$1").toLowerCase()}`,
				value,
			]),
	);

	return (
		<html
			lang={locale}
			suppressHydrationWarning
			className={cn("font-sans", fontVariables)}
		>
			<body
				suppressHydrationWarning
				className="group/layout bg-background font-sans"
				{...bodyAttributes}
			>
				<NextIntlClientProvider locale={locale} messages={messages}>
					<Providers>
						<ActiveThemeProvider initialTheme={themeSettings as never}>
							{children}
						</ActiveThemeProvider>
					</Providers>
				</NextIntlClientProvider>
			</body>
		</html>
	);
}
