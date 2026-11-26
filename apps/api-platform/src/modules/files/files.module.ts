import { type FilesDeps, filesRoutes } from "./files.routes";
import { filesTag } from "./files.tag";

export const filesTags = [filesTag];

export function filesModule(deps: FilesDeps) {
	return filesRoutes(deps);
}
