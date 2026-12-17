import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createPrivilegedSupabase() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("Brak zmiennej środowiskowej SUPABASE_SECRET_KEY");
  }

  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
