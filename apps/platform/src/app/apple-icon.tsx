import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** iOS home-screen icon: green % mark. */
export default function AppleIcon() {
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
					borderRadius: 40,
					color: "#fff",
					fontSize: 110,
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
