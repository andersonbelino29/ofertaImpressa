import type { FieldError } from "../schemas/problem.schema";

export type AppErrorOptions = {
	fix?: string;
	details?: Record<string, unknown>;
	errors?: FieldError[];
	headers?: Record<string, string>;
	cause?: unknown;
};

export class AppError extends Error {
	override readonly name = "AppError";
	readonly fix?: string;
	readonly details?: Record<string, unknown>;
	readonly errors?: FieldError[];
	readonly headers?: Record<string, string>;

	constructor(
		readonly status: number,
		readonly code: string,
		message: string,
		options: AppErrorOptions = {},
	) {
		super(message, { cause: options.cause });
		this.fix = options.fix;
		this.details = options.details;
		this.errors = options.errors;
		this.headers = options.headers;
	}

	static badRequest(message: string, options?: AppErrorOptions) {
		return new AppError(400, "invalid_input", message, options);
	}

	static notFound(message = "Resource not found", options?: AppErrorOptions) {
		return new AppError(404, "not_found", message, options);
	}

	static conflict(message: string, options?: AppErrorOptions) {
		return new AppError(409, "conflict", message, options);
	}
}
