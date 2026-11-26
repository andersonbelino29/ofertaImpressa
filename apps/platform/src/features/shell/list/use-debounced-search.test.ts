import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebouncedSearch } from "./use-debounced-search";

afterEach(() => vi.useRealTimers());

describe("useDebouncedSearch", () => {
	it("commits the text 300 ms after the last change", () => {
		vi.useFakeTimers();
		const onCommit = vi.fn();
		const { result } = renderHook(() => useDebouncedSearch("", onCommit));
		act(() => result.current[1]("arr"));
		act(() => vi.advanceTimersByTime(200));
		act(() => result.current[1]("arroz"));
		act(() => vi.advanceTimersByTime(299));
		expect(onCommit).not.toHaveBeenCalled();
		act(() => vi.advanceTimersByTime(1));
		expect(onCommit).toHaveBeenCalledWith("arroz");
	});

	it("follows the URL value when it changes outside", () => {
		const onCommit = vi.fn();
		const { result, rerender } = renderHook(
			({ value }) => useDebouncedSearch(value, onCommit),
			{ initialProps: { value: "a" } },
		);
		rerender({ value: "b" });
		expect(result.current[0]).toBe("b");
		expect(onCommit).not.toHaveBeenCalled();
	});
});
