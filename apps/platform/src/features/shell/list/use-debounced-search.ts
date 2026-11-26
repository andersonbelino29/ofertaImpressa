"use client";

import { useEffect, useState } from "react";

/** Local text that writes to the URL 300 ms after the user stops typing. */
export function useDebouncedSearch(
	value: string,
	onCommit: (value: string) => void,
	delay = 300,
) {
	const [text, setText] = useState(value);
	useEffect(() => setText(value), [value]);
	useEffect(() => {
		if (text === value) return;
		const timer = setTimeout(() => onCommit(text), delay);
		return () => clearTimeout(timer);
	}, [text, value, onCommit, delay]);
	return [text, setText] as const;
}
