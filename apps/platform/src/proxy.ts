import { AUTH_COOKIE_PREFIX } from "@offer-hub/auth/cookie-prefix";
import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { type AppLocale, routing } from "@/i18n/routing";

const ROOT_ROUTE = "/";
const LANDING_ROUTE = "/select-organization";

const GUEST_ROUTES = [
	"/login",
	"/register",
	"/activate",
	"/forgot-password",
	"/reset-password",
] as const;

const PUBLIC_ROUTES = [
	// Totem station: the device has no admin session (it uses its own credential)
	"/totem",
	"/kiosk",
	"/accept-invitation",
	"/email-verified",
	"/confirm-email",
] as const;

const handleI18nRouting = createMiddleware(routing);

function hasSession(request: NextRequest) {
	const names = [
		`${AUTH_COOKIE_PREFIX}.session_token`,
		`${AUTH_COOKIE_PREFIX}-session_token`,
	];
	return names.some(
		(name) =>
			request.cookies.has(`__Secure-${name}`) || request.cookies.has(name),
	);
}

function isMatch(pathname: string, routes: readonly string[]) {
	return routes.some(
		(route) => pathname === route || pathname.startsWith(`${route}/`),
	);
}

function resolveLocalePath(pathname: string): {
	locale: AppLocale;
	pathname: string;
} {
	for (const locale of routing.locales) {
		if (locale === routing.defaultLocale) continue;
		if (pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)) {
			const stripped = pathname.slice(`/${locale}`.length) || "/";
			return { locale, pathname: stripped };
		}
	}
	return { locale: routing.defaultLocale, pathname };
}

function localizePath(path: string, locale: AppLocale) {
	if (locale === routing.defaultLocale) return path;
	if (path === "/") return `/${locale}`;
	return `/${locale}${path}`;
}

function authRedirect(request: NextRequest): NextResponse | null {
	const { locale, pathname } = resolveLocalePath(request.nextUrl.pathname);
	const isAuthenticated = hasSession(request);
	const isGuestRoute = isMatch(pathname, GUEST_ROUTES);
	const isPublicRoute = isMatch(pathname, PUBLIC_ROUTES);
	const isProtectedRoute =
		!isGuestRoute && !isPublicRoute && pathname !== ROOT_ROUTE;

	if (pathname === ROOT_ROUTE) {
		return NextResponse.redirect(
			new URL(
				localizePath(isAuthenticated ? LANDING_ROUTE : "/login", locale),
				request.url,
			),
		);
	}

	if (isProtectedRoute && !isAuthenticated) {
		const loginUrl = new URL(localizePath("/login", locale), request.url);
		const returnTo = `${pathname}${request.nextUrl.search}`;
		loginUrl.searchParams.set("callbackUrl", returnTo);
		return NextResponse.redirect(loginUrl);
	}

	if (isGuestRoute && isAuthenticated) {
		const callbackUrl = request.nextUrl.searchParams.get("callbackUrl");
		if (
			callbackUrl?.startsWith("/") &&
			!callbackUrl.startsWith("//") &&
			!isMatch(callbackUrl, GUEST_ROUTES)
		) {
			return NextResponse.redirect(new URL(callbackUrl, request.url));
		}
		return NextResponse.redirect(
			new URL(localizePath(LANDING_ROUTE, locale), request.url),
		);
	}

	return null;
}

export async function proxy(request: NextRequest) {
	const redirect = authRedirect(request);
	if (redirect) return redirect;

	return handleI18nRouting(request);
}

export const config = {
	matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
