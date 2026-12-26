import { INDIA_STATES_DISTRICTS } from '../data/locations';
import {
  ApplicationRecord,
  EditableProfileFieldKey,
  ProfileFieldChange,
  SecurityLocks,
  UserProfile,
} from '../types/portal';

/**
 * Generates a 6-digit numeric OTP string.
 */
export function generateOtpCode(rng: () => number = Math.random): string {
  const num = Math.floor(100000 + rng() * 900000);
  return String(num);
}

/**
 * Formats a 4-digit OTP into a 2x2 grid matrix for the compact OTP popup.
 */
export function otpToGrid(code: string): [[string, string], [string, string]] {
  const normalized = code.padEnd(4, '0').slice(0, 4);
  return [
    [normalized[0], normalized[1]],
    [normalized[2], normalized[3]],
  ];
}

/**
 * Generates a 5-character alphanumeric captcha avoiding ambiguous chars (0,O,1,I).
 */
export function generateCaptchaCode(rng: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(rng() * chars.length));
  }
  return code;
}

/**
 * Returns districts for a given Indian state or union territory name.
 */
export function getDistrictsForState(state: string): string[] {
  return INDIA_STATES_DISTRICTS[state] ?? ['Other District'];
}

/**
 * Validates phone number strictly for India (10 digits starting 6-9)
 * or loosely for other countries (7-15 digits).
 */
export function isValidPhoneForCountry(phone: string, country: string): boolean {
  const digits = phone.replace(/\D/g, '');
  if (!country || country === 'India') {
    return /^[6-9]\d{9}$/.test(digits);
  }
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Finds all registered users matching a username, email, or mobile number.
 * Supports shared mobile numbers across multiple User IDs.
 */
export function findRegisteredUsers(users: UserProfile[], identifier: string): UserProfile[] {
  const normalized = normalizeLoginIdentifier(identifier);
  const clean = normalized.toLowerCase();
  const digits = normalized.replace(/\D/g, '');
  if (!clean) return [];
  return users.filter(
    (u) =>
      u.username.toLowerCase().replace(/^@+/, '') === clean ||
      (!u.profileEmailMissing && u.email.toLowerCase() === clean) ||
      (digits.length >= 7 && u.mobile.replace(/\D/g, '') === digits) ||
      u.mobile === normalized
  );
}

/**
 * Finds a registered user by username, email, or mobile number.
 */
export function findRegisteredUser(users: UserProfile[], identifier: string): UserProfile | undefined {
  return findRegisteredUsers(users, identifier)[0];
}

/**
 * Validates a 10-digit Indian mobile number.
 */
export function isValidMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(mobile.trim());
}

/**
 * Validates basic email format.
 */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Parses a page range string like "1-3, 5, 7-8" into 0-based unique sorted indices.
 */
export function parsePageRanges(rangeStr: string, totalPages: number): number[] {
  if (totalPages <= 0) return [];
  const trimmed = rangeStr.trim();
  if (!trimmed) return [];

  const result = new Set<number>();
  const parts = trimmed.split(',');

  for (const part of parts) {
    const token = part.trim();
    if (!token) continue;
    if (token.includes('-')) {
      const [startRaw, endRaw] = token.split('-').map((s) => Number(s.trim()));
      if (!Number.isFinite(startRaw) || !Number.isFinite(endRaw)) continue;
      const start = Math.max(1, Math.min(startRaw, endRaw));
      const end = Math.min(totalPages, Math.max(startRaw, endRaw));
      for (let p = start; p <= end; p++) {
        result.add(p - 1);
      }
    } else {
      const num = Number(token);
      if (Number.isInteger(num) && num >= 1 && num <= totalPages) {
        result.add(num - 1);
      }
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

/**
 * Filters users by name, mobile, email, or username for Admin User Management.
 */
export function filterUsers(users: UserProfile[], query: string): UserProfile[] {
  const q = query.trim().toLowerCase();
  if (!q) return users;
  return users.filter(
    (u) =>
      u.fullName.toLowerCase().includes(q) ||
      u.mobile.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.district.toLowerCase().includes(q)
  );
}

/**
 * Paginates an array cleanly with clamped page bounds.
 */
export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): {
  slice: T[];
  currentPage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const currentPage = Math.max(1, Math.min(page, totalPages));
  const startIndex = (currentPage - 1) * safeSize;
  const endIndex = Math.min(items.length, startIndex + safeSize);
  return {
    slice: items.slice(startIndex, endIndex),
    currentPage,
    totalPages,
    startIndex: items.length === 0 ? 0 : startIndex + 1,
    endIndex,
  };
}

/**
 * Formats byte count into human-readable KB / MB.
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

/**
 * Validates and normalizes an external URL for custom service links.
 * Allows only http/https protocols and blocks dangerous schemes (e.g. javascript:, data:).
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? ''
    : `https://${trimmed}`;
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Computes a simple 0-3 password strength score and label.
 */
export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: 'Empty' | 'Weak' | 'Medium' | 'Strong';
} {
  if (!password) return { score: 0, label: 'Empty' };
  let pts = 0;
  if (password.length >= 6) pts += 1;
  if (password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password)) pts += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) pts += 1;
  if (pts <= 1) return { score: 1, label: 'Weak' };
  if (pts === 2) return { score: 2, label: 'Medium' };
  return { score: 3, label: 'Strong' };
}

/**
 * Validates change-password inputs and returns an error string or null when valid.
 */
export function validatePasswordChange(params: {
  actualCurrent: string;
  enteredCurrent: string;
  newPassword: string;
  confirmPassword: string;
  isDemo?: boolean;
}): string | null {
  const { actualCurrent, enteredCurrent, newPassword, confirmPassword, isDemo } = params;
  if (!isDemo && enteredCurrent !== actualCurrent) {
    return 'Current password is incorrect.';
  }
  if (newPassword.trim().length < 6) {
    return 'New password must be at least 6 characters long.';
  }
  if (!isDemo && newPassword === actualCurrent) {
    return 'New password must be different from your current password.';
  }
  if (newPassword !== confirmPassword) {
    return 'New password and confirm password do not match.';
  }
  return null;
}

/**
 * Maps an application status to timeline step index (1-4) and rejection flag.
 */
export function getApplicationProgressStep(
  status: ApplicationRecord['status']
): { step: number; rejected: boolean; percent: number } {
  switch (status) {
    case 'AI Check':
      return { step: 2, rejected: false, percent: 35 };
    case 'Admin Review':
      return { step: 2, rejected: false, percent: 55 };
    case 'Submitted':
      return { step: 3, rejected: false, percent: 80 };
    case 'Verified':
    case 'Approved':
      return { step: 4, rejected: false, percent: 100 };
    case 'Pending':
      return { step: 2, rejected: false, percent: 35 };
    case 'In Review':
      return { step: 3, rejected: false, percent: 70 };
    case 'Rejected':
      return { step: 3, rejected: true, percent: 100 };
  }
}

/**
 * Filters applications by search query and optional status filter.
 */
export function filterApplications<
  T extends { id: string; serviceType: string; category: string; status: string; mobile: string; applicantName: string }
>(apps: T[], query: string, statusFilter: string = 'All'): T[] {
  const q = query.trim().toLowerCase();
  return apps.filter((a) => {
    if (statusFilter !== 'All' && a.status !== statusFilter) return false;
    if (!q) return true;
    return (
      a.id.toLowerCase().includes(q) ||
      a.serviceType.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.mobile.toLowerCase().includes(q) ||
      a.applicantName.toLowerCase().includes(q)
    );
  });
}

/**
 * Returns remaining milliseconds of a user's temporary lock timer, or 0 if not locked / expired.
 */
export function getUserLockRemainingMs(
  user: Pick<UserProfile, 'lockedUntil'>,
  nowMs: number = Date.now()
): number {
  if (!user.lockedUntil || !Number.isFinite(user.lockedUntil)) return 0;
  return Math.max(0, user.lockedUntil - nowMs);
}

/**
 * Computes effective account status label so expired timers revert cleanly to Active.
 */
export function getEffectiveUserStatus(
  user: Pick<UserProfile, 'status' | 'lockedUntil'>,
  nowMs: number = Date.now()
): UserProfile['status'] {
  const remaining = getUserLockRemainingMs(user, nowMs);
  if (remaining > 0) return 'Timer Pending';
  if (user.status === 'Timer Pending') return 'Active';
  return user.status;
}

/**
 * Formats milliseconds into human-readable countdown like "01m 25s" or "02h 10m 05s".
 */
export function formatRemainingDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
  return `${pad(mins)}m ${pad(secs)}s`;
}

/**
 * Builds a citizen UserProfile from Admin Registration quick-create inputs.
 * ONLY profile photo (emoji avatar) and address (Country/State/District) are auto-filled;
 * all remaining personal details stay empty so the user sees red dots and a reminder notification.
 */
export function buildQuickRegisteredUser(params: {
  username: string;
  mobile: string;
  password: string;
  email?: string;
  now?: Date;
}): UserProfile {
  const cleanUser = params.username.trim();
  const cleanMob = params.mobile.replace(/\D/g, '');
  const cleanEmail = (params.email || '').trim();
  const now = params.now || new Date();
  const registeredAt = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const avatarChoices = [
    { emoji: '😊', bg: 'bg-sky-100' },
    { emoji: '🧑‍💼', bg: 'bg-slate-200' },
    { emoji: '😎', bg: 'bg-amber-100' },
    { emoji: '👨‍💻', bg: 'bg-blue-100' },
    { emoji: '👩‍💼', bg: 'bg-rose-100' },
  ];
  const pick = avatarChoices[Math.abs(cleanUser.length + cleanMob.length) % avatarChoices.length];

  return {
    id: `u-${now.getTime()}`,
    fullName: '',
    dob: '',
    gender: '',
    mobile: cleanMob,
    email: cleanEmail,
    country: 'India',
    state: 'Bihar',
    district: 'Patna',
    username: cleanUser,
    password: params.password,
    avatarType: 'emoji',
    avatarValue: pick.emoji,
    avatarBg: pick.bg,
    status: 'Active',
    lockedUntil: null,
    registeredAt,
    isDemo: false,
    otpVerified: false,
    createdByAdmin: true,
    profileEmailMissing: !cleanEmail,
  };
}

/**
 * Matches a registered user strictly by User ID (username), Full Name, and Mobile Number.
 */
export function findUserByIdentityForReset(
  users: UserProfile[],
  username: string,
  fullName: string,
  mobile: string
): UserProfile | undefined {
  const cleanUser = username.trim().toLowerCase();
  const cleanName = fullName.trim().replace(/\s+/g, ' ').toLowerCase();
  const cleanMob = mobile.replace(/\D/g, '');
  if (!cleanUser || !cleanName || !cleanMob) return undefined;
  return users.find((u) => {
    const uName = u.fullName.trim().replace(/\s+/g, ' ').toLowerCase();
    const uMob = u.mobile.replace(/\D/g, '');
    return u.username.trim().toLowerCase() === cleanUser && uName === cleanName && uMob === cleanMob;
  });
}

/**
 * Validates Forgot / Change Password Option 1 (using old/current password).
 */
export function validateForgotPasswordByOld(params: {
  user?: UserProfile;
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
  locked?: boolean;
}): string | null {
  if (params.locked) {
    return 'Admin has locked password changes right now. Please contact Admin Support.';
  }
  if (!params.user) {
    return 'No registered account found for this User ID / Email / Mobile.';
  }
  if (params.user.password !== params.oldPassword) {
    return 'Old password is incorrect. Please check and try again.';
  }
  if (params.newPassword.trim().length < 6) {
    return 'New password must be at least 6 characters long.';
  }
  if (params.newPassword === params.oldPassword) {
    return 'New password must be different from your old password.';
  }
  if (params.newPassword !== params.confirmPassword) {
    return 'New password and confirm password do not match.';
  }
  return null;
}

/**
 * Validates Forgot Password Option 2 (using User ID, Full Name, Mobile Number + OTP verification).
 */
export function validateForgotPasswordByOtp(params: {
  user?: UserProfile;
  otpGenerated: string | null;
  otpInput: string;
  otpVerified: boolean;
  newPassword: string;
  confirmPassword: string;
  locked?: boolean;
}): string | null {
  if (params.locked) {
    return 'Admin has locked password changes right now. Please contact Admin Support.';
  }
  if (!params.user) {
    return 'User ID, Name, and Mobile Number do not match any registered account.';
  }
  if (!params.otpGenerated) {
    return 'Please click Send OTP first and verify the 6-digit OTP.';
  }
  const otpMatches = params.otpVerified || params.otpInput.trim() === params.otpGenerated;
  if (!otpMatches) {
    return 'Invalid OTP. Please verify the 6-digit OTP sent in the popup.';
  }
  if (params.newPassword.trim().length < 6) {
    return 'New password must be at least 6 characters long.';
  }
  if (params.newPassword !== params.confirmPassword) {
    return 'New password and confirm password do not match.';
  }
  return null;
}

/**
 * Normalizes a Supabase URL (including converting a pasted Supabase Dashboard URL
 * like https://supabase.com/dashboard/project/<ref>/settings/api-keys to https://<ref>.supabase.co).
 * Returns null for invalid or unsafe URLs.
 */
export function normalizeSupabaseUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

    // Convert dashboard URL to project API endpoint URL automatically
    if (parsed.hostname === 'supabase.com' || parsed.hostname === 'app.supabase.com') {
      const match = parsed.pathname.match(/^\/dashboard\/project\/([a-z0-9-]+)(?:\/|$)/i)
        || parsed.pathname.match(/^\/project\/([a-z0-9-]+)(?:\/|$)/i);
      if (match && match[1]) {
        return `https://${match[1].toLowerCase()}.supabase.co`;
      }
      return null;
    }

    if (!parsed.hostname.includes('.')) return null;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return null;
  }
}

/**
 * Formats a Date into a concise readable login timestamp string.
 */
export function formatLoginDateTime(date: Date = new Date()): string {
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export const SUPPORT_PROBLEM_CATEGORIES = [
  'Login Problem',
  'Account Blocked / Timer Lock',
  'Forgot Password / OTP Issue',
  'Registration Closed / Issue',
  'Service Not Working',
  'Website Error / Bug',
  'Other',
] as const;

/**
 * Pure immutable array reorder helper for drag-and-drop lists (sections, service cards).
 */
export function reorderItems<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length
  ) {
    return list;
  }
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

/**
 * Generates an accurate contextual Hindi/English troubleshooting response using live portal state
 * when the AI API endpoint is momentarily unavailable.
 */
export function buildAiSupportFallbackReply(params: {
  category: string;
  userMessage: string;
  userName: string;
  allowRegistrations: boolean;
  maintenanceMode: boolean;
  otpRequiredForLogin: boolean;
  passwordLocked: boolean;
  accountStatus?: string;
}): string {
  const issues: string[] = [];
  if (params.maintenanceMode) {
    issues.push('• अभी वेबसाइट Maintenance Mode में है — कृपया Admin के चालू करने तक प्रतीक्षा करें।');
  }
  if (!params.allowRegistrations) {
    issues.push('• Admin ने अभी नया Registration बंद किया हुआ है।');
  }
  if (params.otpRequiredForLogin) {
    issues.push('• Login के लिए अभी 6-digit OTP verification अनिवार्य है।');
  }
  if (params.passwordLocked) {
    issues.push('• Admin ने अभी Password Change को lock किया हुआ है।');
  }
  if (params.accountStatus === 'Blocked') {
    issues.push('• आपका अकाउंट Admin द्वारा Blocked है। हमने आपकी चैट Admin Support तक भेज दी है।');
  } else if (params.accountStatus === 'Timer Pending') {
    issues.push('• आपके अकाउंट पर temporary Timer Lock लगा है — समय खत्म होते ही आप लॉग इन कर पाएँगे।');
  }

  const header = `नमस्ते ${params.userName}! "${params.category}" से जुड़ी आपकी समस्या समझ आ गई है।`;
  const liveStatus =
    issues.length > 0
      ? `\n\nवर्तमान वेबसाइट स्थिति:\n${issues.join('\n')}`
      : '\n\n• यदि पासवर्ड भूल गए हैं तो Login पेज पर "Forgot Password?" से Old Password या User ID + Name + Mobile OTP द्वारा बदल सकते हैं।\n• पहले से Register होना ज़रूरी है; नया अकाउंट बनाने के लिए "New User? Create an Account First" चुनें।';

  return `${header}${liveStatus}\n\nआपका मैसेज Admin Dashboard → Support Chat में भी पहुँच गया है — Admin जल्द ही आपसे सीधे जवाब देंगे।`;
}

export const MIN_PASSWORD_LENGTH = 6;

export function formatSupabaseSyncError(err: {
  missingTable?: boolean;
  missingColumn?: boolean;
  rlsBlocked?: boolean;
  needsEmailConfirm?: boolean;
  error?: string;
}): string {
  if (err.missingTable) {
    return 'Supabase tables missing! Please run supabase/schema.sql in Supabase SQL Editor.';
  }
  if (err.missingColumn) {
    return 'Supabase table columns missing! Please run updated supabase/schema.sql in Supabase SQL Editor.';
  }
  if (err.rlsBlocked) {
    return 'Supabase RLS policy blocked saving (403)! Please run the RLS policy SQL from supabase/schema.sql in Supabase SQL Editor.';
  }
  if (err.needsEmailConfirm) {
    return 'Email confirmation required in Supabase Auth. Confirm email or disable "Confirm email".';
  }
  const raw = (err.error || '').trim();
  if (!raw) {
    return 'Supabase save failed. Please check your Supabase setup and try again.';
  }
  const shortMsg = raw.length > 140 ? `${raw.slice(0, 140)}…` : raw;
  return `Supabase error: ${shortMsg}`;
}

export type LoginIdentifierKind = 'email' | 'mobile' | 'username' | 'invalid';

/**
 * Normalizes a login identifier: preserves real email addresses,
 * strips leading "@" from @username handles so both "ravi_07" and "@ravi_07" work.
 */
export function normalizeLoginIdentifier(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isValidEmail(trimmed)) return trimmed;
  if (trimmed.startsWith('@')) {
    return trimmed.replace(/^@+/, '').trim();
  }
  return trimmed;
}

/**
 * Classifies a login input into Email, Mobile Number, User ID (username), or invalid.
 * Handles @username handles (e.g. @ravi_patna) as 'username' instead of failing email validation.
 */
export function classifyLoginIdentifier(raw: string): LoginIdentifierKind {
  const clean = normalizeLoginIdentifier(raw);
  if (clean.length < 3) return 'invalid';
  if (isValidEmail(clean)) return 'email';
  const digitsOnly = clean.replace(/\D/g, '');
  if (/^[\d+\-\s()]+$/.test(clean) && digitsOnly.length >= 7 && digitsOnly.length <= 15) {
    return 'mobile';
  }
  return 'username';
}

/* ---------------- Security Locks Master Sync ---------------- */
export const INDIVIDUAL_LOCK_KEYS: (keyof SecurityLocks)[] = [
  'lockProfilePhoto',
  'lockFullName',
  'lockUsername',
  'lockMobile',
  'lockDob',
  'lockEmail',
  'lockGender',
  'lockAddress',
  'lockPassword',
];

/**
 * Updates SecurityLocks while keeping the master "lockEntireProfile" toggle strictly synced:
 * - Turning lockEntireProfile ON turns ALL individual locks ON.
 * - Turning lockEntireProfile OFF turns ALL individual locks OFF.
 * - Turning ANY individual lock OFF automatically turns lockEntireProfile OFF.
 * - Turning ALL individual locks ON automatically turns lockEntireProfile ON.
 */
export function updateSecurityLocks(
  current: SecurityLocks,
  key: keyof SecurityLocks,
  nextVal: boolean
): SecurityLocks {
  if (key === 'lockEntireProfile') {
    const next: SecurityLocks = { ...current, lockEntireProfile: nextVal };
    for (const k of INDIVIDUAL_LOCK_KEYS) {
      next[k] = nextVal;
    }
    return next;
  }
  const next: SecurityLocks = { ...current, [key]: nextVal };
  if (!nextVal) {
    next.lockEntireProfile = false;
  } else {
    next.lockEntireProfile = INDIVIDUAL_LOCK_KEYS.every((k) => Boolean(next[k]));
  }
  return next;
}

/* ---------------- Profile Completeness & Diffing ---------------- */
export const PROFILE_FIELD_LABELS: Record<EditableProfileFieldKey, string> = {
  fullName: 'Full Name',
  dob: 'Date of Birth',
  gender: 'Gender',
  mobile: 'Mobile Number',
  email: 'Email Address',
  username: 'User ID',
  country: 'Country',
  state: 'State',
  district: 'District',
};

const EDITABLE_FIELD_ORDER: EditableProfileFieldKey[] = [
  'fullName',
  'dob',
  'gender',
  'mobile',
  'email',
  'username',
  'country',
  'state',
  'district',
];

export function isSyntheticAuthEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return /@login\.redallservice\.in$/i.test(email.trim());
}

/**
 * Lists profile fields that are currently empty / missing (used for red-dot indicators
 * and automatic incomplete-profile notifications).
 */
export function getIncompleteProfileFields(user: UserProfile): EditableProfileFieldKey[] {
  const missing: EditableProfileFieldKey[] = [];
  if (!user.fullName?.trim()) missing.push('fullName');
  if (!user.dob?.trim()) missing.push('dob');
  if (!user.gender?.trim()) missing.push('gender');
  if (!user.mobile?.trim()) missing.push('mobile');
  if (!user.email?.trim() || user.profileEmailMissing || isSyntheticAuthEmail(user.email)) {
    missing.push('email');
  }
  if (!user.username?.trim()) missing.push('username');
  if (!user.country?.trim()) missing.push('country');
  if (!user.state?.trim()) missing.push('state');
  if (!user.district?.trim()) missing.push('district');
  return missing;
}

/**
 * Diffs editable personal fields (excluding password and photo/avatar) between old and updated profiles.
 */
export function diffProfileFields(prev: UserProfile, next: UserProfile): ProfileFieldChange[] {
  const changes: ProfileFieldChange[] = [];
  for (const field of EDITABLE_FIELD_ORDER) {
    const oldRaw =
      field === 'email' && (prev.profileEmailMissing || isSyntheticAuthEmail(prev.email))
        ? ''
        : String(prev[field] ?? '').trim();
    const newRaw = String(next[field] ?? '').trim();
    if (oldRaw !== newRaw) {
      changes.push({
        field,
        label: PROFILE_FIELD_LABELS[field],
        oldValue: oldRaw || '(Empty)',
        newValue: newRaw || '(Empty)',
      });
    }
  }
  return changes;
}

/* ---------------- Profile Change Applications (RUC/2027/xxxx) ---------------- */
export const AI_CHECK_DURATION_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Formats a Date into a full timestamp with seconds for application slips and tracking history.
 */
export function formatApplicationDateTime(date: Date = new Date()): string {
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

/**
 * Generates the next sequential application number in format RUC/2027/0001.
 */
export function generateRucApplicationNumber(
  existingApps: Pick<ApplicationRecord, 'id'>[],
  year: number = 2027
): string {
  const prefix = `RUC/${year}/`;
  let maxSeq = 0;
  for (const app of existingApps) {
    if (app.id.startsWith(prefix)) {
      const num = parseInt(app.id.slice(prefix.length), 10);
      if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

/**
 * Automatically advances applications from "AI Check" to "Admin Review" once their 2-minute timer completes.
 */
export function advanceAiCheckedApplications(
  apps: ApplicationRecord[],
  nowMs: number = Date.now()
): { apps: ApplicationRecord[]; changed: boolean; promotedIds: string[] } {
  let changed = false;
  const promotedIds: string[] = [];
  const next = apps.map((app) => {
    if (
      app.status === 'AI Check' &&
      typeof app.aiCheckCompletesAtMs === 'number' &&
      nowMs >= app.aiCheckCompletesAtMs
    ) {
      changed = true;
      promotedIds.push(app.id);
      const passedLabel = formatApplicationDateTime(new Date(app.aiCheckCompletesAtMs));
      const history = [
        ...(app.stageHistory || []),
        {
          stage: 'AI Check Passed',
          atMs: app.aiCheckCompletesAtMs,
          atLabel: passedLabel,
          note: 'Automatic 2-minute AI verification completed successfully.',
        },
        {
          stage: 'Admin Review',
          atMs: app.aiCheckCompletesAtMs,
          atLabel: passedLabel,
          note: 'Forwarded to Admin Dashboard for preview & submission.',
        },
      ];
      return {
        ...app,
        status: 'Admin Review' as const,
        stageHistory: history,
      };
    }
    return app;
  });
  return { apps: changed ? next : apps, changed, promotedIds };
}

/**
 * Returns remaining milliseconds for an AI Check stage (0 when done or not in AI Check).
 */
export function getAiCheckRemainingMs(
  app: Pick<ApplicationRecord, 'status' | 'aiCheckCompletesAtMs'>,
  nowMs: number = Date.now()
): number {
  if (app.status !== 'AI Check' || !app.aiCheckCompletesAtMs) return 0;
  return Math.max(0, app.aiCheckCompletesAtMs - nowMs);
}

/**
 * Returns a clear human-readable description of where an application currently sits in the workflow.
 */
export function getApplicationCurrentLocation(
  app: Pick<ApplicationRecord, 'status' | 'aiCheckCompletesAtMs'>,
  nowMs: number = Date.now()
): string {
  switch (app.status) {
    case 'AI Check': {
      const rem = getAiCheckRemainingMs(app, nowMs);
      return rem > 0
        ? `AI Check Desk (Auto-forwarding in ${formatRemainingDuration(rem)})`
        : 'AI Check Desk (Completing...)';
    }
    case 'Admin Review':
      return 'Admin Dashboard → Pending Review Queue';
    case 'Submitted':
      return 'Admin Dashboard → Submitted Applications Queue';
    case 'Verified':
    case 'Approved':
      return 'Completed — Verified & Applied to Profile';
    case 'Rejected':
      return 'Closed — Rejected by Admin';
    case 'In Review':
      return 'Admin Review Desk';
    default:
      return 'Submitted — Pending Verification';
  }
}

/**
 * Formats a clean user display label when fullName might be blank (e.g. admin-created IDs).
 */
export function getUserDisplayName(user: Pick<UserProfile, 'fullName' | 'username'>): string {
  return user.fullName?.trim() || (user.username ? `@${user.username}` : 'Portal User');
}
