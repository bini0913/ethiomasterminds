const MOBILE_STYLE_EXCLUDED_ROUTES = new Set([
  "/",
  "/student-dashboard",
  "/parent-dashboard",
  "/manager-dashboard",
]);

export const shouldUseMobilePageStyle = (pathname: string): boolean =>
  !MOBILE_STYLE_EXCLUDED_ROUTES.has(pathname) && !pathname.startsWith("/school/");
