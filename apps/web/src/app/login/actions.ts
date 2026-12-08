"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isOwnerEmail, localDevBypass, supabaseConfigured, supabaseServer } from "@/lib/auth";

export type SignInState = { sent?: boolean; error?: string; email?: string };

/**
 * Email the sign-in link, for the owner's address only. Any other address gets the same
 * reply and no email, so the form does not reveal whose site this is.
 */
export async function sendSignInLink(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  if (!z.email().safeParse(email).success) return { error: "Enter your email address.", email };
  if (localDevBypass()) redirect("/");
  if (!supabaseConfigured()) {
    return { error: "Sign-in isn't set up yet. Add the Supabase settings to .env.local.", email };
  }
  if (isOwnerEmail(email)) {
    const h = await headers();
    const origin = h.get("origin") ?? `https://${h.get("host")}`;
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${origin}/auth/callback` },
    });
    if (error) {
      console.error("Sign-in link failed:", error.message);
      return { error: "The link wasn't sent. Wait a minute, then try again.", email };
    }
  }
  return { sent: true };
}

export async function signOut() {
  if (supabaseConfigured()) {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
