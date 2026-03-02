import { createClient } from "@supabase/supabase-js";

// Use the Vite proxy (/supabase) so the browser never connects to supabase.co directly.
// This avoids ERR_CONNECTION_CLOSED when accessing via VS Code port forwarding / SSH tunnel.
const supabaseUrl = `${window.location.origin}/supabase`;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseAnonKey) {
  console.warn("Missing VITE_SUPABASE_ANON_KEY");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey ?? "");
export const BUCKET_NAME = import.meta.env.VITE_SUPABASE_BUCKET ?? "worldgen";

// The real Supabase URL (for constructing public URLs returned to the user)
export const SUPABASE_PUBLIC_URL = import.meta.env.VITE_SUPABASE_URL ?? "";

// Convert a real Supabase URL to a proxied URL the browser can load
export function proxyUrl(url: string): string {
  if (SUPABASE_PUBLIC_URL && url.startsWith(SUPABASE_PUBLIC_URL)) {
    return url.replace(SUPABASE_PUBLIC_URL, "/supabase");
  }
  return url;
}
