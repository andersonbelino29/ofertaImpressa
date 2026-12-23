import { afterEach, describe, expect, it } from "vitest";
import {
	clearPendingSignup,
	readPendingSignup,
	savePendingSignup,
} from "./pending-signup";

afterEach(() => {
	sessionStorage.clear();
});

describe("pending-signup", () => {
	it("round-trips the pending market and ignores junk", () => {
		expect(readPendingSignup()).toBeNull();
		savePendingSignup({
			email: "a@b.com",
			marketName: "Mercado",
			whatsapp: "11999990000",
		});
		expect(readPendingSignup()).toEqual({
			email: "a@b.com",
			marketName: "Mercado",
			whatsapp: "11999990000",
		});
		sessionStorage.setItem("ofertahub.pending-signup.v1", "{");
		expect(readPendingSignup()).toBeNull();
		savePendingSignup({
			email: "a@b.com",
			marketName: "Mercado",
			whatsapp: "1",
		});
		clearPendingSignup();
		expect(readPendingSignup()).toBeNull();
	});
});
