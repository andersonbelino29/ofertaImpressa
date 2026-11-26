import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { fontVariables } from "@/lib/fonts";
import { Providers } from "./providers";
import "@offer-hub/ui/globals.css";
import "../styles.css";

export const metadata: Metadata = {
	title: "Oferta Impressa Totem",
	description: "Estação do Totem na loja",
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
	themeColor: "#08160e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="pt-BR" className={fontVariables} suppressHydrationWarning>
			{/* Extensions (e.g. ColorZilla) inject attrs like cz-shortcut-listen on body. */}
			<body
				className="overflow-hidden bg-[#08160e] font-sans"
				suppressHydrationWarning
			>
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
