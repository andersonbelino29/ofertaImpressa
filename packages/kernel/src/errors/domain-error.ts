export type FieldError = {
	/** Dotted path of the input field, e.g. `code` or `targets.0.month`. */
	path: string;
	message: string;
	/** Stable reason the UI can translate (`taken`, `invalid`, `inactive`…). */
	code?: string;
};

const STATUS: Record<string, number> = {
	invalid_input: 400,
	not_found: 404,
	conflict: 409,
	invalid_transition: 409,
};

export type DomainErrorOptions = {
	fix?: string;
	details?: Record<string, unknown>;
	errors?: FieldError[];
	/** Overrides the status derived from `code`. */
	status?: number;
};

const capitalize = (value: string) =>
	value.charAt(0).toUpperCase() + value.slice(1);

/**
 * Every rule violation of every context. The HTTP layer maps it to a Problem
 * by shape (`name` + `code` + `status`); domain code knows nothing about HTTP.
 */
export class DomainError extends Error {
	override readonly name = "DomainError";
	readonly status: number;
	readonly fix?: string;
	readonly details?: Record<string, unknown>;
	readonly errors?: FieldError[];

	constructor(
		readonly code: string,
		message: string,
		options: DomainErrorOptions = {},
	) {
		super(message);
		this.status = options.status ?? STATUS[code] ?? 400;
		this.fix = options.fix;
		this.details = options.details;
		this.errors = options.errors;
	}

	static invalidInput(errors: FieldError[], fix?: string) {
		return new DomainError("invalid_input", "Invalid input", {
			errors,
			fix: fix ?? "Correct the fields listed in `errors` and retry.",
		});
	}

	/** `entity` is a lower-case noun: `store`, `network`, `consumer`… */
	static notFound(entity: string, id: string, fix?: string) {
		return new DomainError("not_found", `${capitalize(entity)} not found`, {
			details: { entity, id },
			fix,
		});
	}

	/** Uniqueness or state conflict; `field` points the UI at the input to fix. */
	static conflict(
		message: string,
		options: {
			field?: string;
			reason?: string;
			fix?: string;
			details?: Record<string, unknown>;
		} = {},
	) {
		return new DomainError("conflict", message, {
			fix: options.fix,
			details: options.details,
			errors: options.field
				? [{ path: options.field, message, code: options.reason ?? "taken" }]
				: undefined,
		});
	}

	static invalidTransition(entity: string, from: string, to: string) {
		return new DomainError(
			"invalid_transition",
			`Cannot change ${entity} status from ${from} to ${to}`,
			{
				details: { entity, from, to },
				fix: "Check the allowed status changes in the API docs.",
			},
		);
	}
}

export function isDomainError(error: unknown): error is DomainError {
	return error instanceof DomainError;
}
