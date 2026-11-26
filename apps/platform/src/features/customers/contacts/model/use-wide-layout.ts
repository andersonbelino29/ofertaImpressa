"use client";

import { useSyncExternalStore } from "react";

/** Two-pane layout (table + conversation) from this width on. */
export const WIDE_QUERY = "(min-width: 1280px)";

function subscribe(onChange: () => void) {
	const media = window.matchMedia(WIDE_QUERY);
	media.addEventListener?.("change", onChange);
	return () => media.removeEventListener?.("change", onChange);
}

/** True on desktop widths: the conversation is a side pane, not a Sheet. */
export function useWideLayout() {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(WIDE_QUERY).matches,
		() => true,
	);
}
