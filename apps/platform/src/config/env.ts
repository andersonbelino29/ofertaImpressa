/** Next.js does not expose Vite's `import.meta.env.DEV`. This matches that flag. */
export const isDev = process.env.NODE_ENV !== "production";
