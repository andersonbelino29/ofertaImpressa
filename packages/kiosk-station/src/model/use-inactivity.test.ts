import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useInactivity } from "./use-inactivity";

afterEach(() => vi.useRealTimers());

describe("useInactivity", () => {
	it("fires after the limit and restarts on activity", () => {
		vi.useFakeTimers();
		const onTimeout = vi.fn();
		renderHook(() => useInactivity(1000, onTimeout));
		act(() => vi.advanceTimersByTime(800));
		act(() => {
			window.dispatchEvent(new Event("pointerdown"));
		});
		act(() => vi.advanceTimersByTime(800));
		expect(onTimeout).not.toHaveBeenCalled();
		act(() => vi.advanceTimersByTime(300));
		expect(onTimeout).toHaveBeenCalledTimes(1);
	});

	it("does nothing without a limit", () => {
		vi.useFakeTimers();
		const onTimeout = vi.fn();
		const { unmount } = renderHook(() => useInactivity(null, onTimeout));
		act(() => vi.advanceTimersByTime(100_000));
		expect(onTimeout).not.toHaveBeenCalled();
		unmount();
	});
});
