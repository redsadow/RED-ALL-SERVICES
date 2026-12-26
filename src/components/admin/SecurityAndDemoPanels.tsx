import React from 'react';
import { UserPlus, RotateCw, Shield, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { SecurityLocks, UserProfile, WebsiteSettings } from '../../types/portal';
import {
  buildQuickRegisteredUser,
  generateCaptchaCode,
  isValidEmail,
  isValidMobile,
  MIN_PASSWORD_LENGTH,
  updateSecurityLocks,
} from '../../utils/portalLogic';

interface DemoIdCreateResult {
  ok: boolean;
  cloudSaved?: boolean;
  error?: string;
}

interface DemoIdCreatorProps {
  existingUsers: UserProfile[];
  onCreateUser: (user: UserProfile) => Promise<DemoIdCreateResult>;
  onNotify: (msg: string) => void;
}

/**
 * Admin Registration -> Create Login ID form:
 * Allows multiple User IDs on the same mobile number, while enforcing unique User ID & Email.
 * Auto-fills ONLY profile photo (emoji avatar) and address (India / Bihar / Patna);
 * personal details stay blank so the user sees red dots and a reminder notification on login.
 */
export function DemoIdCreator({ existingUsers, onCreateUser, onNotify }: DemoIdCreatorProps) {
  const [username, setUsername] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [captcha, setCaptcha] = React.useState(() => generateCaptchaCode());
  const [captchaInput, setCaptchaInput] = React.useState('');
  const [error, setError] = React.useState('');
  const [createdMsg, setCreatedMsg] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const refreshCaptcha = () => {
    setCaptcha(generateCaptchaCode());
    setCaptchaInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreatedMsg('');

    const uid = username.trim();
    const mob = mobile.replace(/\D/g, '');
    const cleanEmail = email.trim().toLowerCase();
    if (uid.length < 3) {
      setError('User ID must be at least 3 characters.');
      return;
    }
    if (!isValidMobile(mob)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (captchaInput.trim().toUpperCase() !== captcha) {
      setError('Invalid captcha code. Please try again.');
      refreshCaptcha();
      return;
    }
    if (existingUsers.some((u) => u.username.toLowerCase() === uid.toLowerCase())) {
      setError('This User ID is already registered. Each User ID can only have one account.');
      return;
    }
    if (
      cleanEmail &&
      existingUsers.some((u) => !u.profileEmailMissing && u.email.toLowerCase() === cleanEmail)
    ) {
      setError('This Email ID is already registered. Each Email can only have one account.');
      return;
    }

    const user = buildQuickRegisteredUser({
      username: uid,
      mobile: mob,
      password,
      email: cleanEmail,
    });
    setSaving(true);
    try {
      const res = await onCreateUser(user);
      if (res.cloudSaved) {
        setCreatedMsg(`ID "${user.username}" created & saved to Supabase! Only photo & address auto-filled.`);
        onNotify(`Created & saved @${user.username} to Supabase!`);
      } else if (res.error) {
        setError(`Saved locally, but Supabase save failed: ${res.error}`);
      } else {
        setCreatedMsg(`ID "${user.username}" created! Only photo & address auto-filled.`);
        onNotify(`Created citizen account @${user.username}!`);
      }
      setUsername('');
      setMobile('');
      setEmail('');
      setPassword('');
      refreshCaptcha();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-[#E11D2E]">
          <UserPlus className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-900">Create Login ID (Admin)</h3>
          <p className="text-xs text-slate-500">
            Multiple User IDs can share one mobile number, while each User ID &amp; Email is unique.
            Only profile photo &amp; address auto-fill; remaining fields stay empty with red-dot alerts on user login.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-white border-2 border-red-500 px-3.5 py-2.5 text-xs font-bold text-red-600 shadow-sm"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <div>
            <span className="block text-[10px] font-black uppercase tracking-wider text-red-600">
              Error
            </span>
            <span>{error}</span>
          </div>
        </div>
      )}
      {createdMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl bg-[#0B2D6E] border-2 border-blue-400 px-3.5 py-2.5 text-xs font-bold text-emerald-300 shadow-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <div>
            <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-400">
              Success
            </span>
            <span>{createdMsg}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">User ID *</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            placeholder="e.g. ravi_patna"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Mobile Number *</label>
          <input
            value={mobile}
            maxLength={10}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
            required
            placeholder="10-digit mobile"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Email (Optional)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Leave blank if needed"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Password *</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Min 6 chars"
            minLength={6}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Captcha *</label>
          <div className="flex items-center gap-1.5">
            <span className="select-none rounded-lg border border-dashed border-[#E11D2E] bg-rose-50 px-2.5 py-2 font-mono text-xs font-black tracking-widest text-[#991b1b]">
              {captcha}
            </span>
            <button
              type="button"
              onClick={refreshCaptcha}
              aria-label="Refresh admin captcha"
              className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-700 hover:bg-slate-200"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <input
              value={captchaInput}
              onChange={(e) => setCaptchaInput(e.target.value)}
              required
              placeholder="Code"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono uppercase"
            />
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#003399] disabled:opacity-60"
      >
        <UserPlus className="h-4 w-4" /> {saving ? 'Saving to Supabase...' : 'Create Login ID'}
      </button>
    </form>
  );
}

interface SecuritySettingsPanelProps {
  settings: WebsiteSettings;
  onUpdateSettings: (next: WebsiteSettings) => void;
  onNotify: (msg: string) => void;
}

const INDIVIDUAL_LOCK_ITEMS: { key: keyof SecurityLocks; label: string; desc: string }[] = [
  { key: 'lockProfilePhoto', label: 'Lock User Profile Photo Change', desc: 'Users cannot upload a new photo or switch emoji.' },
  { key: 'lockFullName', label: 'Lock User Name Change', desc: 'Full Name field becomes read-only in Edit Profile.' },
  { key: 'lockUsername', label: 'Lock User ID Change', desc: 'Username / User ID cannot be edited.' },
  { key: 'lockMobile', label: 'Lock User Mobile Number Change', desc: 'Registered mobile number is locked.' },
  { key: 'lockDob', label: 'Lock User DOB Change', desc: 'Date of Birth cannot be modified.' },
  { key: 'lockEmail', label: 'Lock User Email Change', desc: 'Email address cannot be modified.' },
  { key: 'lockGender', label: 'Lock User Gender Change', desc: 'Gender selection is locked.' },
  { key: 'lockAddress', label: 'Lock User Address Change', desc: 'Country, State, and District fields are locked.' },
  { key: 'lockPassword', label: 'Lock User Password Change', desc: 'Blocks updating password in Change Password.' },
];

function OnOffToggle({
  checked,
  label,
  onToggle,
  activeClass = 'bg-emerald-600',
  testId,
}: {
  checked: boolean;
  label: string;
  onToggle: (next: boolean) => void;
  activeClass?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={() => onToggle(!checked)}
      className={`relative inline-flex h-8 w-[74px] shrink-0 items-center rounded-full border-2 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[#0044CC] ${
        checked ? `${activeClass} border-transparent` : 'bg-slate-200 border-slate-300'
      }`}
    >
      <span
        className={`text-[10px] font-black uppercase tracking-wider transition-all duration-200 ${
          checked ? 'pl-2.5 text-white text-left w-full' : 'pr-2.5 text-slate-600 text-right w-full'
        }`}
      >
        {checked ? 'ON' : 'OFF'}
      </span>
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
          checked ? 'translate-x-[42px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );
}

export function SecuritySettingsPanel({
  settings,
  onUpdateSettings,
  onNotify,
}: SecuritySettingsPanelProps) {
  const locks = settings.securityLocks;
  const regClosed = !settings.allowRegistrations;

  const toggleLock = (key: keyof SecurityLocks, nextVal: boolean) => {
    const updatedLocks = updateSecurityLocks(locks, key, nextVal);
    onUpdateSettings({
      ...settings,
      securityLocks: updatedLocks,
    });
    if (key === 'lockEntireProfile') {
      onNotify(
        nextVal
          ? 'Master lock ON — all User Profile Change Locks turned ON.'
          : 'Master lock OFF — all User Profile Change Locks turned OFF.'
      );
    } else if (!nextVal && locks.lockEntireProfile) {
      onNotify('Lock updated — Master lock automatically turned OFF.');
    } else if (nextVal && updatedLocks.lockEntireProfile && !locks.lockEntireProfile) {
      onNotify('All locks ON — Master lock automatically turned ON.');
    } else {
      onNotify('Security lock updated.');
    }
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm max-w-2xl space-y-5">
      <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
        <div className="h-10 w-10 rounded-xl bg-blue-100 text-[#0044CC] flex items-center justify-center">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Security Settings</h2>
          <p className="text-xs text-slate-500">
            Use ON / OFF switches to control registration access, OTP login checks, and user profile locks.
          </p>
        </div>
      </div>

      {/* Registration & OTP Controls */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
              <span>Disable / Close Public Registrations</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-black uppercase ${
                  regClosed ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {regClosed ? 'Closed' : 'Open'}
              </span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              When ON, new Public Registrations are blocked and visitors see a notification popup.
            </p>
          </div>
          <OnOffToggle
            checked={regClosed}
            label="Disable / Close Public Registrations"
            activeClass="bg-[#E11D2E]"
            testId="toggle-reg-closed"
            onToggle={(next) => {
              onUpdateSettings({ ...settings, allowRegistrations: !next });
              onNotify(next ? 'Public registrations closed.' : 'Public registrations opened.');
            }}
          />
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900">Require OTP for Public Login</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              ON: Public Login requires 6-digit OTP verification. OFF: OTP step is hidden.
            </p>
          </div>
          <OnOffToggle
            checked={settings.otpRequiredForLogin}
            label="Require OTP for Public Login"
            activeClass="bg-[#0044CC]"
            testId="toggle-login-otp"
            onToggle={(next) => {
              onUpdateSettings({ ...settings, otpRequiredForLogin: next });
              onNotify(next ? 'Login OTP enabled.' : 'Login OTP disabled.');
            }}
          />
        </div>
      </div>

      {/* Master Lock Switch */}
      <div className="pt-2 border-t border-slate-100 space-y-2.5">
        <div
          className={`flex items-center justify-between gap-4 rounded-xl border-2 p-4 transition-colors ${
            locks.lockEntireProfile
              ? 'border-[#E11D2E] bg-rose-50'
              : 'border-rose-200 bg-rose-50/50'
          }`}
        >
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#E11D2E]" />
              <span>Lock Entire User Profile Change</span>
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              ON turns ALL locks below ON. OFF turns ALL locks below OFF. Auto-syncs when any individual lock changes.
            </p>
          </div>
          <OnOffToggle
            checked={locks.lockEntireProfile}
            label="Lock Entire User Profile Change"
            activeClass="bg-[#E11D2E]"
            testId="toggle-lockEntireProfile"
            onToggle={(next) => toggleLock('lockEntireProfile', next)}
          />
        </div>

        {/* Granular Profile Edit Locks */}
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pt-2">
          <Lock className="h-3.5 w-3.5" /> User Profile Change Locks
        </h3>
        <div className="grid grid-cols-1 gap-2">
          {INDIVIDUAL_LOCK_ITEMS.map((item) => {
            const isChecked = locks[item.key];
            return (
              <div
                key={item.key}
                className={`flex items-center justify-between gap-4 rounded-xl border p-3 transition-colors ${
                  isChecked ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">{item.label}</p>
                  <p className="text-[11px] text-slate-500">{item.desc}</p>
                </div>
                <OnOffToggle
                  checked={isChecked}
                  label={item.label}
                  activeClass="bg-[#E11D2E]"
                  testId={`toggle-${item.key}`}
                  onToggle={(next) => toggleLock(item.key, next)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
