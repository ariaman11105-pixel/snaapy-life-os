import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const configuredSecret = process.env.KEEP_ALIVE_SECRET;
  const headerSecret = request.headers.get("x-keep-alive-secret");

  if (configuredSecret && headerSecret !== configuredSecret) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let dbStatus = "not_configured";

  if (isSupabaseConfigured()) {
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        { auth: { persistSession: false } }
      );
      // Sentuhan ringan ke PostgREST/Supabase agar proyek gratis tetap aktif (<7 hari)
      await supabase.from("wallets").select("id", { count: "exact", head: true });
      dbStatus = "alive";
    } catch {
      dbStatus = "reachable_with_rls";
    }
  }

  return NextResponse.json({
    ok: true,
    service: "personal-life-os",
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
}
