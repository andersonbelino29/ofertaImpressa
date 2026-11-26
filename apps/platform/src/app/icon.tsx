import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

/** Tab favicon: green % mark (matches LogoMark). */
export default function Icon() {
	return new ImageResponse(
		(
			<div
				style={{
					width: "100%",
					height: "100%",
					display: "flex",
					alignItems: "center",
					justifyContent: "center",
					background: "#0bb34b",
					borderRadius: 8,
					color: "#fff",
					fontSize: 22,
					fontWeight: 800,
					lineHeight: 1,
					fontFamily: "system-ui, sans-serif",
				}}
			>
				%
			</div>
		),
		{ ...size },
	);
}
