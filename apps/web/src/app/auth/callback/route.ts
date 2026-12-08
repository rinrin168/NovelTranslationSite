import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { isOwnerEmail, supabaseServer } from "@/lib/auth";

/** The email link lands here. Exchange it for a session, but only keep it for the owner. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const supabase = await supabaseServer();

  let email: string | undefined;
  if (code) {
    const { data } = await supabase.auth.exchangeCodeForSession(code);
    email = data.user?.email;
  } else if (tokenHash && type) {
    const { data } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    email = data.user?.email;
  }

  if (isOwnerEmail(email)) return NextResponse.redirect(`${origin}/`);
  await supabase.auth.signOut();
  return NextResponse.redirect(`${origin}/login?expired=1`);
}
