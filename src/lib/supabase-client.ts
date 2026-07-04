import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Lazy initialization — client sirf tab banta hai jab pehli baar use ho.
// Isse Vercel static prerender me crash nahi hota jab env vars missing hoon.
let _client: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (_client) return _client;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      '[supabase-client] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set. ' +
      'Add these to your Vercel environment variables.'
    );
  }

  _client = createClient(supabaseUrl, supabaseAnonKey);
  return _client;
}

// Proxy object — existing code ko `supabase.storage`, `supabase.from(...)` etc. sab kaam karega as-is
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getSupabaseClient() as any)[prop];
  },
});
