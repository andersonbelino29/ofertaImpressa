import { describe, expect, it } from "bun:test";
import { sharedSchemas } from "./shared-schemas";

describe("sharedSchemas", () => {
	it("exposes Problem, PageMeta and ResponseMeta as JSON Schema", () => {
		type JsonSchema = {
			$defs: Record<string, { properties: Record<string, unknown> }>;
		};
		const schemas = sharedSchemas() as Record<string, JsonSchema>;
		expect(Object.keys(schemas).sort()).toEqual([
			"PageMeta",
			"Problem",
			"ResponseMeta",
		]);
		expect(schemas.Problem?.$defs.Problem?.properties).toHaveProperty("code");
		expect(schemas.PageMeta?.$defs.PageMeta?.properties).toHaveProperty(
			"nextCursor",
		);
	});
});
