import "./fonts.css";

/**
 * CSS variables live in `fonts.css` (fontsource self-host).
 * Kept as an empty className so layout call sites stay unchanged.
 * Avoids `next/font/google`, which needs network during Docker builds.
 */
export const fontVariables = "";
