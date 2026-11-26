import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// findBy*/waitFor under load (verify runs every package in parallel)
configure({ asyncUtilTimeout: 5000 });

// jsdom gaps used by Radix (popover, select, dialog)
class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver ??=
	ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => {};
window.matchMedia ??= ((query: string) => ({
	matches: false,
	media: query,
	onchange: null,
	addEventListener: () => {},
	removeEventListener: () => {},
	addListener: () => {},
	removeListener: () => {},
	dispatchEvent: () => false,
})) as typeof window.matchMedia;

/** next-intl navigation: plain links and a router spy (no Next runtime in tests). */
export const routerSpy = {
	push: vi.fn(),
	replace: vi.fn(),
	back: vi.fn(),
	refresh: vi.fn(),
	prefetch: vi.fn(),
};
vi.mock("@/i18n/navigation", async () => {
	const React = await import("react");
	return {
		Link: ({
			href,
			children,
			...props
		}: {
			href: string;
			children: React.ReactNode;
		}) => React.createElement("a", { href, ...props }, children),
		useRouter: () => routerSpy,
		usePathname: () => "/",
		redirect: vi.fn(),
	};
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});
