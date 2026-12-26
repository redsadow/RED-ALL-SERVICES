import React from 'react';
import {
  ArrowLeft,
  X,
  KeyRound,
  ShieldCheck,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { OtpPopupState, UserProfile } from '../types/portal';
import {
  findRegisteredUser,
  findUserByIdentityForReset,
  generateOtpCode,
  getPasswordStrength,
  validateForgotPasswordByOld,
  validateForgotPasswordByOtp,
} from '../utils/portalLogic';

interface ForgotPasswordModalProps {
  open: boolean;
  existingUsers: UserProfile[];
  initialIdentifier?: string;
  passwordLocked: boolean;
  externalOtpFill: {
    code: string;
    context: 'register' | 'login' | 'edit' | 'reset';
    nonce: number;
  } | null;
  onTriggerOtp: (popup: OtpPopupState) => void;
  onResetSuccess: (user: UserProfile, newPassword: string) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function ForgotPasswordModal({
  open,
  existingUsers,
  initialIdentifier = '',
  passwordLocked,
  externalOtpFill,
  onTriggerOtp,
  onResetSuccess,
  onClose,
  onNotify,
}: ForgotPasswordModalProps) {
  const [mode, setMode] = React.useState<'old' | 'otp'>('old');
  const [error, setError] = React.useState('');

  // Option 1: Change using old password
  const [oldIdentifier, setOldIdentifier] = React.useState(initialIdentifier);
  const [oldPassword, setOldPassword] = React.useState('');
  const [oldNewPass, setOldNewPass] = React.useState('');
  const [oldConfirmPass, setOldConfirmPass] = React.useState('');
  const [showOldPass, setShowOldPass] = React.useState(false);
  const [showOldNewPass, setShowOldNewPass] = React.useState(false);

  // Option 2: Reset using User ID, Name, Mobile + OTP verification
  const [otpUserId, setOtpUserId] = React.useState(initialIdentifier);
  const [otpName, setOtpName] = React.useState('');
  const [otpMobile, setOtpMobile] = React.useState('');
  const [generatedOtp, setGeneratedOtp] = React.useState<string | null>(null);
  const [otpInput, setOtpInput] = React.useState('');
  const [otpVerified, setOtpVerified] = React.useState(false);
  const [otpNewPass, setOtpNewPass] = React.useState('');
  const [otpConfirmPass, setOtpConfirmPass] = React.useState('');
  const [showOtpNewPass, setShowOtpNewPass] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setError('');
    setOldIdentifier(initialIdentifier);
    setOtpUserId(initialIdentifier);
    setOldPassword('');
    setOldNewPass('');
    setOldConfirmPass('');
    setOtpName('');
    setOtpMobile('');
    setGeneratedOtp(null);
    setOtpInput('');
    setOtpVerified(false);
    setOtpNewPass('');
    setOtpConfirmPass('');
  }, [open, initialIdentifier]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  React.useEffect(() => {
    if (!open || !externalOtpFill || externalOtpFill.context !== 'reset') return;
    setOtpInput(externalOtpFill.code);
    if (generatedOtp && externalOtpFill.code === generatedOtp) {
      setOtpVerified(true);
      setError('');
      onNotify('OTP verified for password reset!');
    }
  }, [open, externalOtpFill, generatedOtp, onNotify]);

  if (!open) return null;

  const strengthOld = getPasswordStrength(oldNewPass);
  const strengthOtp = getPasswordStrength(otpNewPass);

  const handleSendResetOtp = () => {
    setError('');
    if (passwordLocked) {
      setError('Admin has locked password changes right now. Please contact Admin Support.');
      return;
    }
    const cleanMob = otpMobile.replace(/\D/g, '');
    if (!otpUserId.trim() || !otpName.trim() || cleanMob.length < 7) {
      setError('Please enter User ID, Full Name, and Mobile Number first.');
      return;
    }
    const matched = findUserByIdentityForReset(existingUsers, otpUserId, otpName, cleanMob);
    if (!matched) {
      setError('User ID, Name, and Mobile Number do not match any registered account.');
      return;
    }
    const code = generateOtpCode();
    setGeneratedOtp(code);
    setOtpVerified(false);
    setOtpInput('');
    onTriggerOtp({
      open: true,
      code,
      targetLabel:
        matched.country && matched.country !== 'India' ? cleanMob : `+91 ${cleanMob}`,
      context: 'reset',
    });
  };

  const handleVerifyResetOtp = () => {
    setError('');
    if (!generatedOtp) {
      setError('Click Send OTP first.');
      return;
    }
    if (otpInput.trim() === generatedOtp) {
      setOtpVerified(true);
      onNotify('Mobile OTP verified!');
    } else {
      setOtpVerified(false);
      setError('Invalid OTP entered. Please check the 6-digit OTP popup.');
    }
  };

  const handleSubmitOld = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const matched = findRegisteredUser(existingUsers, oldIdentifier);
    const err = validateForgotPasswordByOld({
      user: matched,
      oldPassword,
      newPassword: oldNewPass,
      confirmPassword: oldConfirmPass,
      locked: passwordLocked,
    });
    if (err || !matched) {
      setError(err || 'Could not verify account.');
      return;
    }
    onResetSuccess(matched, oldNewPass);
  };

  const handleSubmitOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const matched = findUserByIdentityForReset(existingUsers, otpUserId, otpName, otpMobile);
    const err = validateForgotPasswordByOtp({
      user: matched,
      otpGenerated: generatedOtp,
      otpInput,
      otpVerified,
      newPassword: otpNewPass,
      confirmPassword: otpConfirmPass,
      locked: passwordLocked,
    });
    if (err || !matched) {
      setError(err || 'Could not verify account.');
      return;
    }
    onResetSuccess(matched, otpNewPass);
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Forgot Password"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#071A3D] to-[#d3121d] px-5 py-4 text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to login"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 shrink-0">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-extrabold leading-tight">Forgot / Change Password</h2>
              <p className="text-[11px] text-rose-100">
                Choose either Old Password or User ID + Name + Mobile OTP
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close forgot password"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {passwordLocked && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-800">
              <Lock className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Admin has locked password changes right now. Please contact Admin Support.</span>
            </div>
          )}

          {/* Two selectable options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Password reset method">
            <button
              type="button"
              role="radio"
              aria-checked={mode === 'old'}
              onClick={() => {
                setMode('old');
                setError('');
              }}
              className={`rounded-xl border p-3 text-left transition-all flex items-start gap-2.5 ${
                mode === 'old'
                  ? 'border-[#d3121d] bg-rose-50 ring-1 ring-[#d3121d]/20'
                  : 'border-slate-200 bg-slate-50 hover:bg-white'
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border shrink-0 ${
                  mode === 'old'
                    ? 'border-[#d3121d] bg-[#d3121d] text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">1. Old Password</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  Purana password dal kar naya password badlein
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={mode === 'otp'}
              onClick={() => {
                setMode('otp');
                setError('');
              }}
              className={`rounded-xl border p-3 text-left transition-all flex items-start gap-2.5 ${
                mode === 'otp'
                  ? 'border-[#0044CC] bg-blue-50 ring-1 ring-[#0044CC]/20'
                  : 'border-slate-200 bg-slate-50 hover:bg-white'
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full border shrink-0 ${
                  mode === 'otp'
                    ? 'border-[#0044CC] bg-[#0044CC] text-white'
                    : 'border-slate-300 bg-white text-transparent'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">2. ID, Name &amp; OTP</p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                  User ID, Naam, Mobile OTP verify karke badlein
                </p>
              </div>
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* OPTION 1: Old Password */}
          {mode === 'old' && (
            <form onSubmit={handleSubmitOld} className="space-y-3">
              <div>
                <label htmlFor="fp-old-uid" className="block text-xs font-bold text-slate-700 mb-1">
                  User ID / Email / Mobile *
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="fp-old-uid"
                    type="text"
                    required
                    disabled={passwordLocked}
                    value={oldIdentifier}
                    onChange={(e) => setOldIdentifier(e.target.value)}
                    placeholder="e.g. you@gmail.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fp-old-pass" className="block text-xs font-bold text-slate-700 mb-1">
                  Old (Current) Password *
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="fp-old-pass"
                    type={showOldPass ? 'text' : 'password'}
                    required
                    disabled={passwordLocked}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Enter old password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPass((v) => !v)}
                    aria-label="Toggle old password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showOldPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fp-old-new" className="block text-xs font-bold text-slate-700 mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      id="fp-old-new"
                      type={showOldNewPass ? 'text' : 'password'}
                      required
                      disabled={passwordLocked}
                      value={oldNewPass}
                      onChange={(e) => setOldNewPass(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-9 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOldNewPass((v) => !v)}
                      aria-label="Toggle new password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showOldNewPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="fp-old-confirm" className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="fp-old-confirm"
                    type="password"
                    required
                    disabled={passwordLocked}
                    value={oldConfirmPass}
                    onChange={(e) => setOldConfirmPass(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {oldNewPass && (
                <StrengthBar score={strengthOld.score} label={strengthOld.label} />
              )}

              <button
                type="submit"
                disabled={passwordLocked}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#d3121d] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#b00e17] disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" /> Change Password
              </button>
            </form>
          )}

          {/* OPTION 2: User ID, Name, Mobile + OTP Verified */}
          {mode === 'otp' && (
            <form onSubmit={handleSubmitOtp} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fp-otp-uid" className="block text-xs font-bold text-slate-700 mb-1">
                    User ID (Username) *
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="fp-otp-uid"
                      type="text"
                      required
                      disabled={passwordLocked}
                      value={otpUserId}
                      onChange={(e) => {
                        setOtpUserId(e.target.value);
                        setOtpVerified(false);
                        setGeneratedOtp(null);
                      }}
                      placeholder="Enter your User ID"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="fp-otp-name" className="block text-xs font-bold text-slate-700 mb-1">
                    Full Name (Naam) *
                  </label>
                  <input
                    id="fp-otp-name"
                    type="text"
                    required
                    disabled={passwordLocked}
                    value={otpName}
                    onChange={(e) => {
                      setOtpName(e.target.value);
                      setOtpVerified(false);
                      setGeneratedOtp(null);
                    }}
                    placeholder="e.g. Rohit Kumar"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fp-otp-mobile" className="block text-xs font-bold text-slate-700 mb-1">
                  Registered Mobile Number *
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="fp-otp-mobile"
                      type="tel"
                      maxLength={15}
                      required
                      disabled={passwordLocked}
                      value={otpMobile}
                      onChange={(e) => {
                        setOtpMobile(e.target.value.replace(/\D/g, ''));
                        setOtpVerified(false);
                        setGeneratedOtp(null);
                      }}
                      placeholder="Registered mobile number"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm tabular-nums focus:border-[#0044CC] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={passwordLocked}
                    onClick={handleSendResetOtp}
                    className="rounded-xl bg-[#071A3D] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#0f2d63] whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    Send OTP
                  </button>
                </div>
              </div>

              {/* OTP Verify Row */}
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#071A3D]">OTP Verify:</span>
                <input
                  id="fp-otp-code"
                  type="text"
                  maxLength={6}
                  aria-label="Reset Password OTP"
                  disabled={passwordLocked}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit OTP"
                  className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums focus:border-[#0044CC] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={passwordLocked}
                  onClick={handleVerifyResetOtp}
                  className="rounded-lg bg-[#0044CC] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003399] disabled:opacity-50"
                >
                  Verify OTP
                </button>
                {otpVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="fp-otp-new" className="block text-xs font-bold text-slate-700 mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      id="fp-otp-new"
                      type={showOtpNewPass ? 'text' : 'password'}
                      required
                      disabled={passwordLocked}
                      value={otpNewPass}
                      onChange={(e) => setOtpNewPass(e.target.value)}
                      placeholder="Min 6 chars"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 pr-9 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOtpNewPass((v) => !v)}
                      aria-label="Toggle reset password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showOtpNewPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="fp-otp-confirm" className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm Password *
                  </label>
                  <input
                    id="fp-otp-confirm"
                    type="password"
                    required
                    disabled={passwordLocked}
                    value={otpConfirmPass}
                    onChange={(e) => setOtpConfirmPass(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {otpNewPass && (
                <StrengthBar score={strengthOtp.score} label={strengthOtp.label} />
              )}

              <button
                type="submit"
                disabled={passwordLocked}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0044CC] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#003399] disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" /> Verify &amp; Reset Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function StrengthBar({ score, label }: { score: 0 | 1 | 2 | 3; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 grid grid-cols-3 gap-1">
        {[1, 2, 3].map((lvl) => (
          <div
            key={lvl}
            className={`h-1.5 rounded-full ${
              score >= lvl
                ? score === 1
                  ? 'bg-rose-500'
                  : score === 2
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
                : 'bg-slate-200'
            }`}
          />
        ))}
      </div>
      <span className="text-[11px] font-bold text-slate-600">{label}</span>
    </div>
  );
}
