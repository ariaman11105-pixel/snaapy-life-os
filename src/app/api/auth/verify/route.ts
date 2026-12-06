import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAllowedUserEmail, isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ authorized: true, mode: "local-preview" });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ authorized: false }, { status: 401 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ authorized: false, reason: "unauthenticated" }, { status: 401 });
  }

  if (!isAllowedUserEmail(user.email)) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { authorized: false, reason: "unauthorized_email" },
      { status: 403 }
    );
  }

  return NextResponse.json({
    authorized: true,
    email: user.email,
  });
}
