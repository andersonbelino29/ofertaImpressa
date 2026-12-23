import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

configure({ asyncUtilTimeout: 5000 });

vi.mock("@/env", () => ({
	ENV: {
		NODE_ENV: "test" as const,
		NEXT_PUBLIC_SERVER_URL: "http://localhost:3000",
	},
}));

class ResizeObserverStub {
	observe() {}
	unobserve() {}
	disconnect() {}
}
globalThis.ResizeObserver ??=
	ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};

export const routerSpy = {
	push: vi.fn(),
	replace: vi.fn(),
	back: vi.fn(),
	refresh: vi.fn(),
};

vi.mock("next/navigation", () => ({
	useRouter: () => routerSpy,
}));

const storage = new Map<string, string>();
vi.stubGlobal("sessionStorage", {
	getItem: (key: string) => storage.get(key) ?? null,
	setItem: (key: string, value: string) => {
		storage.set(key, value);
	},
	removeItem: (key: string) => {
		storage.delete(key);
	},
	clear: () => storage.clear(),
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	storage.clear();
});
