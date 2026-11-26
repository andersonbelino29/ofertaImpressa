import { describe, expect, it } from "vitest";
import { kioskTheme } from "./theme";

describe("kioskTheme", () => {
	const colors = { primaryColor: "#078738", secondaryColor: "#0bb34b" };

	it("classic uses the primary color with white text", () => {
		expect(kioskTheme({ style: "classic", ...colors })).toMatchObject({
			background: "#078738",
			ink: "#ffffff",
			button: "#0bb34b",
			buttonInk: "#102c20",
		});
	});

	it("classic on a light primary switches to dark ink", () => {
		expect(
			kioskTheme({
				style: "classic",
				primaryColor: "#ffd400",
				secondaryColor: "#000000",
			}),
		).toMatchObject({ ink: "#102c20", buttonInk: "#ffffff" });
	});

	it("minimal and contrast backgrounds; defaults for empty colors", () => {
		expect(kioskTheme({ style: "minimal", ...colors })).toMatchObject({
			background: "#f7faf8",
			ink: "#173b2a",
		});
		expect(kioskTheme({ style: "contrast", ...colors })).toMatchObject({
			background: "#16232d",
			ink: "#ffffff",
		});
		expect(
			kioskTheme({ style: "classic", primaryColor: "", secondaryColor: "" })
				.background,
		).toBe("#078738");
	});
});
