"use client";

import { useSyncExternalStore } from "react";
import type { NavCrumb } from "@/config/navigation";

/**
 * Crumbs a screen asks the header to show (detail pages: "Lojas › Loja
 * Paulista"). `PageHeader` publishes them; `SiteHeader` reads them. Without a
 * screen override the header falls back to the menu trail of the URL.
 */
export type PageCrumbs = { items?: NavCrumb[]; current?: string };

let snapshot: PageCrumbs | null = null;
const listeners = new Set<() => void>();

export function setPageCrumbs(next: PageCrumbs | null) {
	snapshot = next;
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function usePageCrumbs() {
	return useSyncExternalStore(
		subscribe,
		() => snapshot,
		() => null,
	);
}
