const KEY = "ofertahub.pending-signup.v1";

export type PendingSignup = {
	email: string;
	marketName: string;
	whatsapp: string;
};

export function savePendingSignup(value: PendingSignup) {
	sessionStorage.setItem(KEY, JSON.stringify(value));
}

export function readPendingSignup(): PendingSignup | null {
	try {
		const raw = sessionStorage.getItem(KEY);
		if (!raw) return null;
		const parsed = JSON.parse(raw) as PendingSignup;
		if (!parsed?.email || !parsed.marketName) return null;
		return parsed;
	} catch {
		return null;
	}
}

export function clearPendingSignup() {
	sessionStorage.removeItem(KEY);
}
