// Runs before every request: refreshes the sign-in cookie and keeps signed-out visitors
// on the sign-in page. Pages and API routes still check the owner themselves.
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// The extension routes check their own token, because the extension has no sign-in cookie.
const PUBLIC = ["/login", "/auth/callback", "/api/extension"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const bypass = process.env.NODE_ENV === "development" && process.env.LOCAL_DEV_NO_AUTH === "1";
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  let response = NextResponse.next({ request });
  let email: string | null = null;
  if (bypass) {
    email = "local-dev";
  } else if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    const { data } = await supabase.auth.getUser();
    email = data.user?.email ?? null;
  }

  const owner = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const allowed = bypass || Boolean(email && owner && email.toLowerCase() === owner);
  if (allowed || isPublic) return response;

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
