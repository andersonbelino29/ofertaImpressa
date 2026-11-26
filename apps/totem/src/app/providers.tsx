"use client";

import messages from "@offer-hub/kiosk-station/messages/pt-BR/KioskStation.json";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { enterImmersiveMode } from "@/native/immersive";

export function Providers({ children }: { children: ReactNode }) {
	const [client] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: { retry: false, refetchOnWindowFocus: false },
				},
			}),
	);

	useEffect(() => {
		void enterImmersiveMode();
	}, []);

	return (
		<NextIntlClientProvider
			locale="pt-BR"
			messages={messages}
			timeZone="America/Sao_Paulo"
		>
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		</NextIntlClientProvider>
	);
}
