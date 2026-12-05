const AUTH_ROUTES = new Set(["/login", "/register", "/forgot-password"]);

export function getSafeNextPath(value: string | null | undefined): string | null {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f]/.test(value)
  ) {
    return null;
  }

  return value;
}

export function getAuthRedirect(
  pathname: string,
  search: string,
  isAuthenticated: boolean,
): string | null {
  const searchParams = new URLSearchParams(search);

  if (pathname === "/manifest.webmanifest" || pathname === "/api" || pathname.startsWith("/api/")) {
    return null;
  }

  if (isAuthenticated && AUTH_ROUTES.has(pathname)) {
    return getSafeNextPath(searchParams.get("next")) ?? "/";
  }

  if (!isAuthenticated && !AUTH_ROUTES.has(pathname) && !pathname.startsWith("/auth/")) {
    const requestedPath = getSafeNextPath(`${pathname}${search}`) ?? "/";
    return `/login?next=${encodeURIComponent(requestedPath)}`;
  }

  return null;
}
