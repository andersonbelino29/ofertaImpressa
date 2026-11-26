"use client";
import { Toaster } from "@offer-hub/ui/components/sonner";
import { TooltipProvider } from "@offer-hub/ui/components/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import NextTopLoader from "nextjs-toploader";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { useState } from "react";
import { ApiError } from "@/lib/api/api-error";

/** Retries only what can succeed later (network, 5xx); never a 4xx. */
export function shouldRetry(failureCount: number, error: unknown) {
	if (error instanceof ApiError && error.status >= 400 && error.status < 500)
		return false;
	return failureCount < 2;
}

export function createQueryClient() {
	return new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 30_000,
				retry: shouldRetry,
				refetchOnWindowFocus: false,
			},
			mutations: { retry: false },
		},
	});
}

export default function Providers({ children }: { children: React.ReactNode }) {
	const [queryClient] = useState(createQueryClient);
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeProvider
				attribute="class"
				defaultTheme="system"
				enableSystem
				disableTransitionOnChange
				scriptProps={
					typeof window === "undefined"
						? undefined
						: { type: "application/json" }
				}
			>
				<TooltipProvider>
					<NuqsAdapter>{children}</NuqsAdapter>
					<Toaster position="top-center" richColors />
					<NextTopLoader
						color="var(--primary)"
						showSpinner={false}
						height={2}
						shadow={false}
					/>
				</TooltipProvider>
			</ThemeProvider>
		</QueryClientProvider>
	);
}
