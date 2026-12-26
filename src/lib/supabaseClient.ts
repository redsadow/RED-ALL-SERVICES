import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { normalizeSupabaseUrl } from '../utils/portalLogic';

const DEFAULT_SUPABASE_URL = 'https://pgrzlmofushaagvujglb.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_2bs3Et22BzecjpJGoy_qUg_CzCMb3IO';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim() || DEFAULT_SUPABASE_URL;
const rawClientKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim() || DEFAULT_SUPABASE_PUBLISHABLE_KEY;

// Safety guard: never initialize a browser client with a private Supabase secret key.
const isSafeBrowserKey = Boolean(rawClientKey) && !rawClientKey.startsWith('sb_secret_');

export const resolvedSupabaseUrl: string | null = normalizeSupabaseUrl(rawUrl);

export const isSupabaseConfigured: boolean = Boolean(
  resolvedSupabaseUrl && isSafeBrowserKey
);

/**
 * Browser-safe Supabase client (env-first: VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).
 * Falls back to the project's public URL and RLS-scoped publishable client key.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(resolvedSupabaseUrl!, rawClientKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;
