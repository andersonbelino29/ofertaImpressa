import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import messages from "../i18n/messages/pt-BR/KioskStation.json";

export function createTestQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				retry: false,
				refetchInterval: false,
				refetchOnWindowFocus: false,
			},
			mutations: { retry: false },
		},
	});
}

export function Providers({
	children,
	client = createTestQueryClient(),
}: {
	children: ReactNode;
	client?: QueryClient;
}) {
	return (
		<NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="UTC">
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		</NextIntlClientProvider>
	);
}

export function renderWithProviders(
	ui: ReactElement,
	options: { client?: QueryClient } = {},
) {
	return render(<Providers {...options}>{ui}</Providers>);
}
