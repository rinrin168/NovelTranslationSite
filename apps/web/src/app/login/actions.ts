"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isOwnerEmail, localDevBypass, supabaseConfigured, supabaseServer } from "@/lib/auth";

export type SignInState = { error?: string; email?: string };

const WRONG = "The email or password is wrong.";

/**
 * Sign in with email and password. Only the owner's address can get in; any other address, and any
 * wrong password, gets the same reply, so the form does not reveal whose site this is.
 */
export async function signIn(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!z.email().safeParse(email).success) return { error: "Enter your email address.", email };
  if (!password) return { error: "Enter your password.", email };
  if (localDevBypass()) redirect("/");
  if (!supabaseConfigured()) {
    return { error: "Sign-in isn't set up yet. Add the Supabase settings to .env.local.", email };
  }
  if (!isOwnerEmail(email)) return { error: WRONG, email };
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !isOwnerEmail(data.user?.email)) {
    if (error) console.error("Sign-in failed:", error.message);
    await supabase.auth.signOut();
    return { error: WRONG, email };
  }
  redirect("/");
}

export async function signOut() {
  if (supabaseConfigured()) {
    const supabase = await supabaseServer();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
