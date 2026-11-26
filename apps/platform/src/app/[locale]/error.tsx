"use client";

import { StatusScreen } from "@/features/shell/status-screen";

export default function LocaleError({
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	return <StatusScreen code="500" reset={reset} />;
}
