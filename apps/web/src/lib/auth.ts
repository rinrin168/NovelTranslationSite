// The owner check. Every page and API request goes through it: only OWNER_EMAIL may use the site.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";

export const supabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && process.env.OWNER_EMAIL);

/**
 * Lets you look at the pages on your own computer before Supabase is set up.
 * Only in `next dev` (never in a production build) and only when LOCAL_DEV_NO_AUTH=1.
 */
export const localDevBypass = () =>
  process.env.NODE_ENV === "development" && process.env.LOCAL_DEV_NO_AUTH === "1";

export const isOwnerEmail = (email: string | null | undefined) =>
  Boolean(email && process.env.OWNER_EMAIL && email.trim().toLowerCase() === process.env.OWNER_EMAIL.trim().toLowerCase());

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy refreshes them.
        }
      },
    },
  });
}

/** The signed-in owner's email, or null. */
export async function ownerEmail(): Promise<string | null> {
  if (localDevBypass()) return process.env.OWNER_EMAIL || "local-dev";
  if (!supabaseConfigured()) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return isOwnerEmail(data.user?.email) ? data.user!.email! : null;
}

/** For pages: send anyone else to the sign-in page. */
export async function requireOwner(): Promise<string> {
  const email = await ownerEmail();
  if (!email) redirect("/login");
  return email;
}

/** For API routes: null when allowed, or a 401 response to return. */
export async function denyUnlessOwner(): Promise<Response | null> {
  return (await ownerEmail()) ? null : Response.json({ error: "Sign in to continue." }, { status: 401 });
}
