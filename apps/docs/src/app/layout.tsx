import { RootProvider } from "fumadocs-ui/provider/next";

import "./global.css";
import type { Metadata } from "next";
import { Inter } from "next/font/google";

const inter = Inter({
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: {
		default: "OfertaHub",
		template: "%s — OfertaHub",
	},
	description:
		"Documentação das APIs do OfertaHub: autenticação, lojas, Totens, promoções, contatos, campanhas e indicadores.",
};

export default function Layout({ children }: LayoutProps<"/">) {
	return (
		<html lang="pt-BR" className={inter.className} suppressHydrationWarning>
			<body className="flex min-h-screen flex-col">
				<RootProvider theme={{ defaultTheme: "light" }}>
					{children}
				</RootProvider>
			</body>
		</html>
	);
}
