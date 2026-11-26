import { describe, expect, it, vi } from "vitest";
import { saveFile } from "./save-file";

describe("saveFile", () => {
	it("clicks a temporary download link and revokes the URL", () => {
		const create = vi.fn(() => "blob:x");
		const revoke = vi.fn();
		Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
		const click = vi
			.spyOn(HTMLAnchorElement.prototype, "click")
			.mockImplementation(() => {});
		saveFile(new Blob(["a"]), "lojas.csv");
		expect(click).toHaveBeenCalledOnce();
		expect(revoke).toHaveBeenCalledWith("blob:x");
		expect(document.querySelector("a[download]")).toBeNull();
	});
});
