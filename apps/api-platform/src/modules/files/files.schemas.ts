import { z } from "zod";

export const logoUploadSchema = z.object({
	file: z
		.file({ error: "Selecione uma imagem." })
		.describe("PNG, JPG, WEBP or SVG, up to 2 MB"),
});

export const uploadedFileSchema = z
	.object({
		url: z.string().describe("Public URL to store in `logoUrl`"),
		key: z.string(),
	})
	.meta({ id: "UploadedFile" });
