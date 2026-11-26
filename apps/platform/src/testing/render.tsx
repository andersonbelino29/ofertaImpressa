import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import type { ReactElement, ReactNode } from "react";
import messages from "../../messages/pt-BR";

export function createTestQueryClient() {
	return new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
}

export function Providers({
	children,
	searchParams = "",
	onUrlUpdate,
	client = createTestQueryClient(),
}: {
	children: ReactNode;
	searchParams?: string;
	onUrlUpdate?: (event: UrlUpdateEvent) => void;
	client?: QueryClient;
}) {
	return (
		<NextIntlClientProvider locale="pt-BR" messages={messages} timeZone="UTC">
			<QueryClientProvider client={client}>
				<NuqsTestingAdapter
					searchParams={searchParams}
					onUrlUpdate={onUrlUpdate}
					hasMemory
				>
					{children}
				</NuqsTestingAdapter>
			</QueryClientProvider>
		</NextIntlClientProvider>
	);
}

/** Renders with i18n (pt-BR), React Query and an in-memory URL. */
export function renderWithProviders(
	ui: ReactElement,
	options: {
		searchParams?: string;
		onUrlUpdate?: (event: UrlUpdateEvent) => void;
		client?: QueryClient;
	} = {},
) {
	return render(<Providers {...options}>{ui}</Providers>);
}
