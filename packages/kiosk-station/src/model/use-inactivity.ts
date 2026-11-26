"use client";

import { useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "touchstart"] as const;

/**
 * Calls `onTimeout` after `limitMs` without pointer/key activity; any activity
 * restarts the count. `null` disables the timer.
 */
export function useInactivity(
	limitMs: number | null,
	onTimeout: () => void,
	resetKey?: unknown,
) {
	const callback = useRef(onTimeout);
	callback.current = onTimeout;
	useEffect(() => {
		void resetKey;
		if (limitMs === null) return;
		let timer = setTimeout(() => callback.current(), limitMs);
		const restart = () => {
			clearTimeout(timer);
			timer = setTimeout(() => callback.current(), limitMs);
		};
		for (const name of ACTIVITY_EVENTS) window.addEventListener(name, restart);
		return () => {
			clearTimeout(timer);
			for (const name of ACTIVITY_EVENTS)
				window.removeEventListener(name, restart);
		};
	}, [limitMs, resetKey]);
}
