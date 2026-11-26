import { ANY_CREDENTIAL, type Auth, authPlugin } from "@offer-hub/auth";
import {
	dataEnvelope,
	inputErrorResponses,
	ok,
	problemResponses,
} from "@offer-hub/http";
import { assertImage, type FileStorage, isSafeKey } from "@offer-hub/storage";
import { trackOperation } from "@offer-hub/telemetry";
import { randomUUIDv7 } from "bun";
import { Elysia } from "elysia";
import { logoUploadSchema, uploadedFileSchema } from "./files.schemas";
import { filesTag } from "./files.tag";

export type FilesDeps = {
	auth: Auth;
	storage: FileStorage;
	/** Base URL of this API, e.g. `http://localhost:3000`. */
	publicUrl: string;
};

const notFound = () =>
	new Response(
		JSON.stringify({ code: "not_found", title: "File not found", status: 404 }),
		{ status: 404, headers: { "content-type": "application/problem+json" } },
	);

export function filesRoutes(deps: FilesDeps) {
	const base = deps.publicUrl.replace(/\/$/, "");

	return new Elysia({ name: "files-routes" })
		.use(authPlugin(deps.auth))
		.post(
			"/v1/uploads/logos",
			async ({ authContext, body }) => {
				const bytes = new Uint8Array(await body.file.arrayBuffer());
				const { contentType, extension } = assertImage(bytes);
				const key = `logos/${authContext.organizationId}/${randomUUIDv7()}.${extension}`;
				await trackOperation("file.upload_logo", { contentType }, () =>
					deps.storage.put(key, bytes, contentType),
				);
				return ok({ url: `${base}/v1/files/${key}`, key });
			},
			{
				auth: { permission: "store:update" },
				parse: "formdata",
				body: logoUploadSchema,
				response: {
					200: dataEnvelope(uploadedFileSchema),
					...inputErrorResponses,
				},
				detail: {
					tags: [filesTag.name],
					summary: "Upload a logo",
					description:
						"Multipart `file`. The type is checked by content (PNG, JPG, WEBP, SVG without scripts), up to 2 MB.",
					security: ANY_CREDENTIAL,
				},
			},
		)
		.get(
			"/v1/files/*",
			async ({ params }) => {
				const key = params["*"];
				if (!isSafeKey(key)) return notFound();
				const file = await deps.storage.get(key);
				if (!file) return notFound();
				return new Response(file.body, {
					headers: {
						"content-type": file.contentType,
						"cache-control": "public, max-age=31536000, immutable",
						"x-content-type-options": "nosniff",
						"content-security-policy":
							"default-src 'none'; style-src 'unsafe-inline'",
					},
				});
			},
			{
				response: problemResponses(404),
				detail: {
					tags: [filesTag.name],
					summary: "Read an uploaded file",
					description: "Public. Cached for a year: keys never change content.",
					responses: { 200: { description: "The file" } },
				},
			},
		);
}
