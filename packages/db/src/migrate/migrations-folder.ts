import { resolve } from "node:path";

export const DEFAULT_MIGRATIONS_FOLDER = resolve(
	import.meta.dir,
	"../migrations",
);
