import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: [],
});

export const config = {
  // Exclude Next assets and the API-key-authenticated ingest endpoint from session redirects.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/v1/ingest).*)"],
};
