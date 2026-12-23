import "@offer-hub/ui/globals.css";
import { Toaster } from "@offer-hub/ui/components/sonner";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
	title: {
		default: "Ops · OfertaHub",
		template: "%s · Ops OfertaHub",
	},
	description: "Console interno de operações OfertaHub.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="pt-BR">
			<body className="min-h-screen bg-background font-sans antialiased">
				<main className="mx-auto flex w-full max-w-6xl flex-col px-4 py-8">
					{children}
				</main>
				<Toaster richColors position="top-center" />
			</body>
		</html>
	);
}
