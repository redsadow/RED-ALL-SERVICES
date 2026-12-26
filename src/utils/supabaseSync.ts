import { LoginLogRecord, UserProfile, UserRole } from '../types/portal';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { formatLoginDateTime, isValidEmail, normalizeLoginIdentifier } from './portalLogic';

export interface SupabaseAuthResult {
  ok: boolean;
  userId?: string;
  hasSession?: boolean;
  needsEmailConfirm?: boolean;
  error?: string;
}

export interface SupabaseSyncResult {
  ok: boolean;
  missingTable?: boolean;
  missingColumn?: boolean;
  rlsBlocked?: boolean;
  error?: string;
}

export const REQUIRED_PORTAL_USER_COLUMNS = [
  'id',
  'auth_user_id',
  'username',
  'full_name',
  'email',
  'mobile',
  'dob',
  'gender',
  'country',
  'state',
  'district',
  'avatar_type',
  'avatar_value',
  'avatar_bg',
  'status',
  'registered_at',
  'last_login_at',
  'otp_verified',
  'updated_at',
] as const;

export const REQUIRED_LOGIN_LOG_COLUMNS = [
  'user_id',
  'auth_user_id',
  'username',
  'full_name',
  'role',
  'login_at',
  'login_date_label',
  'user_agent',
] as const;

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    (typeof err.message === 'string' && err.message.includes('Could not find the table'))
  );
}

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = typeof err.message === 'string' ? err.message.toLowerCase() : '';
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    (msg.includes('could not find the') && msg.includes('column')) ||
    (msg.includes('column') && msg.includes('does not exist'))
  );
}

function isRlsBlockedError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = typeof err.message === 'string' ? err.message.toLowerCase() : '';
  return err.code === '42501' || msg.includes('row-level security policy');
}

/**
 * Safely strips sensitive fields (never sends plaintext passwords) before
 * syncing user profile data to Supabase public.portal_users.
 * Uses authUserId (valid UUID from Supabase Auth) for both id and auth_user_id
 * so it matches uuid-typed primary keys in Supabase cleanly.
 */
function toSafeProfileRow(user: UserProfile, authUserId: string) {
  return {
    id: authUserId,
    auth_user_id: authUserId,
    username: user.username.trim(),
    full_name: user.fullName.trim(),
    email: user.email.trim(),
    mobile: user.mobile.replace(/\D/g, ''),
    dob: user.dob || '',
    gender: user.gender || '',
    country: user.country || 'India',
    state: user.state || '',
    district: user.district || '',
    avatar_type: user.avatarType,
    avatar_value: user.avatarType === 'emoji' ? user.avatarValue : '',
    avatar_bg: user.avatarBg || 'bg-slate-200',
    status: user.status,
    registered_at: user.registeredAt,
    otp_verified: Boolean(user.otpVerified),
    updated_at: new Date().toISOString(),
  };
}

export async function signUpWithSupabaseAuth(
  user: UserProfile
): Promise<SupabaseAuthResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  if (!user.email || !user.email.includes('@')) {
    return { ok: false, error: 'A valid email address is required for Supabase Auth.' };
  }
  if (user.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters for Supabase Auth.' };
  }
  try {
    const { data, error } = await supabase.auth.signUp({
      email: user.email.trim(),
      password: user.password,
      options: {
        data: {
          portal_user_id: user.id,
          username: user.username.trim(),
          full_name: user.fullName.trim(),
          mobile: user.mobile.replace(/\D/g, ''),
          dob: user.dob || '',
          gender: user.gender || '',
          country: user.country || 'India',
          state: user.state || '',
          district: user.district || '',
          avatar_type: user.avatarType,
          avatar_value: user.avatarType === 'emoji' ? user.avatarValue : '',
          avatar_bg: user.avatarBg || 'bg-slate-200',
          registered_at: user.registeredAt,
          otp_verified: Boolean(user.otpVerified),
        },
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const hasSession = Boolean(data.session);
    return {
      ok: true,
      userId: data.user?.id,
      hasSession,
      needsEmailConfirm: Boolean(data.user?.id && !hasSession),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Supabase sign-up failed' };
  }
}

export async function signInWithSupabaseAuth(
  email: string,
  password: string
): Promise<SupabaseAuthResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  if (!email || !email.includes('@') || !password) {
    return { ok: false, error: 'Email and password required' };
  }
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return {
        ok: false,
        needsEmailConfirm: error.message.toLowerCase().includes('email not confirmed'),
        error: error.message,
      };
    }
    return { ok: true, userId: data.user?.id, hasSession: Boolean(data.session) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Supabase sign-in failed' };
  }
}

export async function updatePasswordInSupabaseAuth(
  newPassword: string
): Promise<SupabaseSyncResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters' };
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user?.id) {
      return { ok: false, error: 'No active Supabase session' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Password sync failed' };
  }
}

export interface ResolveEmailResult {
  ok: boolean;
  email?: string;
  missingRpc?: boolean;
  error?: string;
}

const PROFILE_CACHE_TTL_MS = 60_000;
const LOGIN_LOGS_CACHE_TTL_MS = 30_000;
const EMAIL_LOOKUP_CACHE_TTL_MS = 120_000;

const profileCache = new Map<string, { row: Record<string, unknown> | null; ts: number }>();
const profileInFlight = new Map<string, Promise<{ ok: boolean; row?: Record<string, unknown> | null; missingTable?: boolean; missingColumn?: boolean; rlsBlocked?: boolean; error?: string }>>();
const emailLookupCache = new Map<string, { email: string; ts: number }>();
let loginLogsCache: { rows: LoginLogRecord[]; ts: number } | null = null;

export function clearSupabaseCaches(): void {
  profileCache.clear();
  profileInFlight.clear();
  emailLookupCache.clear();
  loginLogsCache = null;
}

function isMissingRpcError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = typeof err.message === 'string' ? err.message.toLowerCase() : '';
  return (
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    (msg.includes('could not find the function') && msg.includes('resolve_login_email')) ||
    (msg.includes('function') && msg.includes('does not exist'))
  );
}

/**
 * Safely resolves a Mobile Number or User ID (username) to its registered Email
 * via the strictly scoped public.resolve_login_email RPC function in Supabase.
 * Caches resolved lookups briefly in memory to avoid repeated network lag.
 */
export async function resolveLoginEmailFromSupabase(
  identifier: string
): Promise<ResolveEmailResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  const clean = normalizeLoginIdentifier(identifier);
  if (clean.length < 3) {
    return { ok: false, error: 'Please enter a valid Email, Mobile Number, or User ID.' };
  }
  if (isValidEmail(clean)) {
    return { ok: true, email: clean };
  }

  const cacheKey = clean.toLowerCase();
  const cached = emailLookupCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < EMAIL_LOOKUP_CACHE_TTL_MS) {
    return { ok: true, email: cached.email };
  }

  try {
    const { data, error } = await supabase.rpc('resolve_login_email', {
      p_identifier: clean,
    });
    if (error) {
      return {
        ok: false,
        missingRpc: isMissingRpcError(error),
        error: error.message,
      };
    }
    const email = typeof data === 'string' ? data.trim() : '';
    if (!email || !email.includes('@')) {
      return { ok: false, error: 'No account found with this Mobile Number or User ID.' };
    }
    emailLookupCache.set(cacheKey, { email, ts: Date.now() });
    return { ok: true, email };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Account lookup failed' };
  }
}

export async function signOutSupabaseAuth(): Promise<void> {
  clearSupabaseCaches();
  if (!isSupabaseConfigured || !supabase) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // non-blocking logout
  }
}

export interface SupabaseLoginWithProfileResult {
  ok: boolean;
  user?: UserProfile;
  authUserId?: string;
  notFound?: boolean;
  needsEmailConfirm?: boolean;
  missingTable?: boolean;
  missingColumn?: boolean;
  rlsBlocked?: boolean;
  error?: string;
}

/**
 * Maps a public.portal_users row from Supabase (plus optional local profile/password fallback)
 * into the app's UserProfile shape. Passwords are never read from or stored in portal_users.
 */
export function rowToUserProfile(
  row: Record<string, unknown>,
  fallback?: Partial<UserProfile>
): UserProfile {
  const rawAvatarType: 'image' | 'emoji' =
    row.avatar_type === 'image' ? 'image' : fallback?.avatarType || 'emoji';
  const dbAvatarValue = typeof row.avatar_value === 'string' && row.avatar_value ? row.avatar_value : '';
  const avatarValue =
    rawAvatarType === 'image' && fallback?.avatarType === 'image' && fallback.avatarValue
      ? fallback.avatarValue
      : dbAvatarValue || fallback?.avatarValue || '😊';

  const rawGender = String(row.gender || fallback?.gender || '');
  const gender: 'Male' | 'Female' | 'Other' | '' =
    rawGender === 'Male' || rawGender === 'Female' || rawGender === 'Other' ? rawGender : '';

  const statusVal =
    row.status === 'Blocked' || row.status === 'Timer Pending' || row.status === 'Active' || row.status === 'Pending'
      ? row.status
      : fallback?.status || 'Active';

  return {
    id: fallback?.id || String(row.id || ''),
    supabaseAuthId: String(row.auth_user_id || row.id || fallback?.supabaseAuthId || ''),
    fullName: String(row.full_name || fallback?.fullName || 'Portal User'),
    dob: String(row.dob || fallback?.dob || ''),
    gender,
    mobile: String(row.mobile || fallback?.mobile || ''),
    email: String(row.email || fallback?.email || ''),
    country: String(row.country || fallback?.country || 'India'),
    state: String(row.state || fallback?.state || ''),
    district: String(row.district || fallback?.district || ''),
    username: String(row.username || fallback?.username || String(row.email || '').split('@')[0] || 'user'),
    password: '',
    avatarType: rawAvatarType,
    avatarValue,
    avatarBg: String(row.avatar_bg || fallback?.avatarBg || 'bg-slate-200'),
    status: statusVal,
    lockedUntil: fallback?.lockedUntil ?? null,
    registeredAt: String(row.registered_at || fallback?.registeredAt || 'Registered'),
    lastLoginAt:
      typeof row.last_login_at === 'string' && row.last_login_at
        ? formatLoginDateTime(new Date(row.last_login_at))
        : fallback?.lastLoginAt,
    isDemo: false,
    otpVerified: Boolean(row.otp_verified ?? fallback?.otpVerified ?? false),
  };
}

/**
 * Fetches the currently authenticated user's own profile row from public.portal_users
 * under the strict RLS policy ("auth.uid() = id or auth.uid() = auth_user_id").
 * Uses a 60s in-memory TTL cache and in-flight deduplication to eliminate redundant requests & lag.
 */
export async function fetchOwnProfileFromSupabase(
  explicitAuthUserId?: string,
  opts?: { forceRefresh?: boolean }
): Promise<{ ok: boolean; row?: Record<string, unknown> | null; missingTable?: boolean; missingColumn?: boolean; rlsBlocked?: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  try {
    let uid = explicitAuthUserId;
    if (!uid) {
      const { data: sessionData } = await supabase.auth.getSession();
      uid = sessionData.session?.user?.id;
    }
    if (!uid) {
      return { ok: false, error: 'No authenticated Supabase session' };
    }

    if (!opts?.forceRefresh) {
      const cached = profileCache.get(uid);
      if (cached && Date.now() - cached.ts < PROFILE_CACHE_TTL_MS) {
        return { ok: true, row: cached.row };
      }
      const existingPromise = profileInFlight.get(uid);
      if (existingPromise) {
        return existingPromise;
      }
    }

    const request = (async () => {
      const { data, error } = await supabase!
        .from('portal_users')
        .select('*')
        .eq('id', uid)
        .maybeSingle();
      if (error) {
        return {
          ok: false,
          missingTable: isMissingTableError(error),
          missingColumn: isMissingColumnError(error),
          rlsBlocked: isRlsBlockedError(error),
          error: error.message,
        };
      }
      const row = (data as Record<string, unknown> | null) || null;
      profileCache.set(uid, { row, ts: Date.now() });
      return { ok: true, row };
    })();

    profileInFlight.set(uid, request);
    try {
      return await request;
    } finally {
      profileInFlight.delete(uid);
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to load profile' };
  }
}

/**
 * Authenticates directly with Supabase Auth (RLS-compliant), loads the user's real profile
 * from public.portal_users (creating the row if it didn't exist yet), and returns the hydrated UserProfile.
 * Works across any device, browser, or incognito window even when localStorage is empty.
 */
export async function authenticateWithSupabaseAndLoadProfile(params: {
  email: string;
  password: string;
  localMatch?: UserProfile;
}): Promise<SupabaseLoginWithProfileResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  const cleanEmail = params.email.trim();
  if (!cleanEmail.includes('@') || !params.password) {
    return { ok: false, error: 'Valid email and password are required.' };
  }

  const authRes = await signInWithSupabaseAuth(cleanEmail, params.password);

  if (!authRes.ok || !authRes.userId) {
    return {
      ok: false,
      needsEmailConfirm: authRes.needsEmailConfirm,
      error: authRes.error || 'Incorrect email or password.',
    };
  }

  const uid = authRes.userId;
  const profileRes = await fetchOwnProfileFromSupabase(uid);
  if (!profileRes.ok) {
    return {
      ok: false,
      missingTable: profileRes.missingTable,
      missingColumn: profileRes.missingColumn,
      rlsBlocked: profileRes.rlsBlocked,
      error: profileRes.error,
    };
  }

  const { data: userData } = await supabase.auth.getUser();
  const meta = (userData?.user?.user_metadata || {}) as Record<string, unknown>;

  let hydrated: UserProfile;
  if (profileRes.row) {
    hydrated = rowToUserProfile(profileRes.row, {
      ...params.localMatch,
      email: cleanEmail,
      password: '',
      supabaseAuthId: uid,
    });
  } else {
    const rawMetaGender = String(meta.gender || params.localMatch?.gender || '');
    const metaGender: 'Male' | 'Female' | 'Other' | '' =
      rawMetaGender === 'Male' || rawMetaGender === 'Female' || rawMetaGender === 'Other'
        ? rawMetaGender
        : '';
    const metaAvatarType: 'image' | 'emoji' =
      params.localMatch?.avatarType || (meta.avatar_type === 'image' ? 'image' : 'emoji');
    hydrated = {
      id: params.localMatch?.id || uid,
      supabaseAuthId: uid,
      fullName: String(meta.full_name || params.localMatch?.fullName || cleanEmail.split('@')[0] || 'Portal User'),
      dob: String(meta.dob || params.localMatch?.dob || ''),
      gender: metaGender,
      mobile: String(meta.mobile || params.localMatch?.mobile || ''),
      email: cleanEmail,
      country: String(meta.country || params.localMatch?.country || 'India'),
      state: String(meta.state || params.localMatch?.state || ''),
      district: String(meta.district || params.localMatch?.district || ''),
      username: String(meta.username || params.localMatch?.username || cleanEmail.split('@')[0] || 'user'),
      password: '',
      avatarType: metaAvatarType,
      avatarValue: params.localMatch?.avatarValue || String(meta.avatar_value || '😊'),
      avatarBg: params.localMatch?.avatarBg || String(meta.avatar_bg || 'bg-sky-100'),
      status: params.localMatch?.status || 'Active',
      lockedUntil: params.localMatch?.lockedUntil ?? null,
      registeredAt: String(meta.registered_at || params.localMatch?.registeredAt || formatLoginDateTime(new Date())),
      otpVerified: Boolean(meta.otp_verified ?? params.localMatch?.otpVerified ?? false),
    };
    const seedRes = await syncUserProfileToSupabase(hydrated, uid);
    if (!seedRes.ok) {
      return {
        ok: false,
        missingTable: seedRes.missingTable,
        missingColumn: seedRes.missingColumn,
        rlsBlocked: seedRes.rlsBlocked,
        error: seedRes.error,
      };
    }
  }

  return { ok: true, user: hydrated, authUserId: uid };
}

/**
 * Checks whether an active Supabase Auth session exists for the current user.
 * Does not require or fall back to plaintext localStorage passwords.
 */
export async function ensureSupabaseSessionForUser(user: UserProfile): Promise<SupabaseAuthResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Supabase not configured' };
  }
  const { data: sessionData } = await supabase.auth.getSession();
  const activeUser = sessionData.session?.user;
  if (activeUser?.id) {
    const matchesEmail =
      !user.email ||
      !activeUser.email ||
      activeUser.email.toLowerCase() === user.email.trim().toLowerCase();
    const matchesId = !user.supabaseAuthId || user.supabaseAuthId === activeUser.id;
    if (matchesEmail || matchesId) {
      return { ok: true, userId: activeUser.id, hasSession: true };
    }
  }
  return {
    ok: false,
    error: 'Supabase session expired. Please log in again with your registered Email and Password.',
  };
}

/**
 * Syncs non-secret user profile fields to public.portal_users via POST upsert
 * (requires active Supabase Auth session under RLS).
 */
export async function syncUserProfileToSupabase(
  user: UserProfile,
  explicitAuthUserId?: string
): Promise<SupabaseSyncResult> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured' };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const authUserId = explicitAuthUserId || sessionData.session?.user?.id || user.supabaseAuthId;
    if (!authUserId) return { ok: false, error: 'No authenticated Supabase session' };

    const row = toSafeProfileRow(user, authUserId);
    const { error } = await supabase
      .from('portal_users')
      .upsert(row, { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        missingTable: isMissingTableError(error),
        missingColumn: isMissingColumnError(error),
        rlsBlocked: isRlsBlockedError(error),
        error: error.message,
      };
    }
    profileCache.set(authUserId, { row, ts: Date.now() });
    if (row.username) emailLookupCache.set(row.username.toLowerCase(), { email: row.email, ts: Date.now() });
    if (row.mobile) emailLookupCache.set(row.mobile, { email: row.email, ts: Date.now() });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Profile sync failed' };
  }
}

/**
 * Records a login date/timestamp in public.login_logs (POST insert)
 * and updates last_login_at on public.portal_users (POST upsert).
 */
export async function logLoginDateToSupabase(
  user: UserProfile,
  role: UserRole,
  now: Date = new Date()
): Promise<SupabaseSyncResult> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured' };
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const authUserId = sessionData.session?.user?.id || user.supabaseAuthId;
    if (!authUserId) return { ok: false, error: 'No authenticated Supabase session' };

    const isoNow = now.toISOString();
    const label = formatLoginDateTime(now);

    const { error: upsertErr } = await supabase
      .from('portal_users')
      .upsert({ ...toSafeProfileRow(user, authUserId), last_login_at: isoNow }, { onConflict: 'id' });
    if (upsertErr) {
      return {
        ok: false,
        missingTable: isMissingTableError(upsertErr),
        missingColumn: isMissingColumnError(upsertErr),
        rlsBlocked: isRlsBlockedError(upsertErr),
        error: upsertErr.message,
      };
    }

    const { error: logErr } = await supabase.from('login_logs').insert({
      user_id: authUserId,
      auth_user_id: authUserId,
      username: user.username.trim(),
      full_name: user.fullName.trim(),
      role,
      login_at: isoNow,
      login_date_label: label,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 180) : '',
    });
    if (logErr) {
      return {
        ok: false,
        missingTable: isMissingTableError(logErr),
        missingColumn: isMissingColumnError(logErr),
        rlsBlocked: isRlsBlockedError(logErr),
        error: logErr.message,
      };
    }
    loginLogsCache = null;
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Login log sync failed' };
  }
}

/**
 * Fetches recent login date records for the authenticated user (bounded + 30s cached query).
 */
export async function fetchRecentLoginLogsFromSupabase(
  maxRows: number = 30
): Promise<LoginLogRecord[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  if (loginLogsCache && Date.now() - loginLogsCache.ts < LOGIN_LOGS_CACHE_TTL_MS) {
    return loginLogsCache.rows.slice(0, maxRows);
  }
  try {
    const safeLimit = Math.min(Math.max(1, maxRows), 100);
    const { data, error } = await supabase
      .from('login_logs')
      .select('id, user_id, username, full_name, role, login_at, login_date_label')
      .order('login_at', { ascending: false })
      .limit(safeLimit);

    if (error || !Array.isArray(data)) return [];
    const mapped: LoginLogRecord[] = data.map((row) => ({
      id: row.id as number | string,
      userId: String(row.user_id || ''),
      username: String(row.username || ''),
      fullName: String(row.full_name || ''),
      role: row.role === 'official' ? 'official' : 'public',
      loginAt: String(row.login_at || ''),
      loginDateLabel: String(row.login_date_label || ''),
    }));
    loginLogsCache = { rows: mapped, ts: Date.now() };
    return mapped;
  } catch {
    return [];
  }
}
