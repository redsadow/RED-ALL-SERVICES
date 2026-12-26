import React from 'react';
import {
  User,
  UserPlus,
  ShieldCheck,
  Lock,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Eye,
  EyeOff,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Zap,
  Clock,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Headset,
} from 'lucide-react';
import { AdminChatMessage, AvatarType, OtpPopupState, UserProfile, WebsiteSettings } from '../types/portal';
import { COUNTRIES_A_TO_Z, INDIA_STATES_A_TO_Z } from '../data/locations';
import {
  classifyLoginIdentifier,
  findRegisteredUser,
  findRegisteredUsers,
  formatRemainingDuration,
  formatSupabaseSyncError,
  generateCaptchaCode,
  generateOtpCode,
  getDistrictsForState,
  getEffectiveUserStatus,
  getUserLockRemainingMs,
  isValidEmail,
  isValidPhoneForCountry,
  normalizeLoginIdentifier,
} from '../utils/portalLogic';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import {
  authenticateWithSupabaseAndLoadProfile,
  resolveLoginEmailFromSupabase,
} from '../utils/supabaseSync';
import { AvatarPicker } from './AvatarPicker';
import { TermsModal } from './TermsModal';
import { FloatingAlertPop } from './NotificationPop';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { LoginHelpSupportModal } from './LoginHelpSupportModal';

interface AuthViewProps {
  existingUsers: UserProfile[];
  settings: WebsiteSettings;
  chatMessages: AdminChatMessage[];
  onSendSupportChatMessage: (msg: AdminChatMessage) => void;
  onRegisterSuccess: (user: UserProfile) => Promise<{ ok: boolean; cloudSaved?: boolean; error?: string }>;
  onResetPassword: (userId: string, newPassword: string) => void;
  onLoginSuccess: (
    user: UserProfile,
    role: 'public' | 'official',
    adminToken?: string,
    opts?: { skipSupabaseSignIn?: boolean }
  ) => void;
  onTriggerOtp: (popup: OtpPopupState) => void;
  externalOtpFill: { code: string; context: 'register' | 'login' | 'edit' | 'reset'; nonce: number } | null;
  onNotify: (msg: string) => void;
}

export function AuthView({
  existingUsers,
  settings,
  chatMessages,
  onSendSupportChatMessage,
  onRegisterSuccess,
  onResetPassword,
  onLoginSuccess,
  onTriggerOtp,
  externalOtpFill,
  onNotify,
}: AuthViewProps) {
  const [tab, setTab] = React.useState<'public' | 'register' | 'official'>('public');
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');
  const [termsOpen, setTermsOpen] = React.useState(false);
  const [forgotOpen, setForgotOpen] = React.useState(false);
  const [supportOpen, setSupportOpen] = React.useState(false);
  const [alertPop, setAlertPop] = React.useState<{
    open: boolean;
    title: string;
    message: string;
    tone: 'warning' | 'timer';
  }>({ open: false, title: '', message: '', tone: 'warning' });
  const alertTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFloatingAlert = React.useCallback(
    (title: string, message: string, tone: 'warning' | 'timer' = 'warning', autoCloseMs?: number) => {
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
      setAlertPop({ open: true, title, message, tone });
      if (autoCloseMs && autoCloseMs > 0) {
        alertTimerRef.current = setTimeout(() => {
          setAlertPop((prev) => ({ ...prev, open: false }));
        }, autoCloseMs);
      }
    },
    []
  );

  React.useEffect(() => {
    return () => {
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, []);

  const showRegistrationsClosedPop = () => {
    const msg = 'Admin ne abhi Public Registrations band kiya hai, thodi der baad try karein.';
    setError(msg);
    showFloatingAlert('Registrations Closed', msg, 'warning', 4500);
  };

  // Public Login state
  const [loginUser, setLoginUser] = React.useState('');
  const [loginPass, setLoginPass] = React.useState('');
  const [loginShowPass, setLoginShowPass] = React.useState(false);
  const [loginLoading, setLoginLoading] = React.useState(false);
  const [loginMobile, setLoginMobile] = React.useState('');
  const [loginOtpInput, setLoginOtpInput] = React.useState('');
  const [generatedLoginOtp, setGeneratedLoginOtp] = React.useState<string | null>(null);
  const [captcha, setCaptcha] = React.useState(() => generateCaptchaCode());
  const [captchaInput, setCaptchaInput] = React.useState('');

  // Register state (all 12 fields + 25 emoji/photo + OTP)
  const [regName, setRegName] = React.useState('');
  const [regDob, setRegDob] = React.useState('');
  const [regGender, setRegGender] = React.useState<'Male' | 'Female' | 'Other' | ''>('');
  const [regMobile, setRegMobile] = React.useState('');
  const [regOtpInput, setRegOtpInput] = React.useState('');
  const [generatedRegOtp, setGeneratedRegOtp] = React.useState<string | null>(null);
  const [regOtpVerified, setRegOtpVerified] = React.useState(false);
  const [regEmail, setRegEmail] = React.useState('');
  const [regUsername, setRegUsername] = React.useState('');
  const [regCountry, setRegCountry] = React.useState('');
  const [regState, setRegState] = React.useState('');
  const [regDistrict, setRegDistrict] = React.useState('');
  const [regPassword, setRegPassword] = React.useState('');
  const [regConfirmPassword, setRegConfirmPassword] = React.useState('');
  const [regShowPass, setRegShowPass] = React.useState(false);
  const [regAvatarType, setRegAvatarType] = React.useState<AvatarType>('emoji');
  const [regAvatarValue, setRegAvatarValue] = React.useState('');
  const [regAvatarBg, setRegAvatarBg] = React.useState<string | undefined>(undefined);
  const [regTerms, setRegTerms] = React.useState(false);
  const [regSaving, setRegSaving] = React.useState(false);

  // Official Login state
  const [offId, setOffId] = React.useState('');
  const [offPass, setOffPass] = React.useState('');
  const [offLoading, setOffLoading] = React.useState(false);
  const [offShowPass, setOffShowPass] = React.useState(false);

  React.useEffect(() => {
    if (!externalOtpFill) return;
    if (externalOtpFill.context === 'login') {
      setLoginOtpInput(externalOtpFill.code);
    } else if (externalOtpFill.context === 'register') {
      setRegOtpInput(externalOtpFill.code);
      if (generatedRegOtp && externalOtpFill.code === generatedRegOtp) {
        setRegOtpVerified(true);
        onNotify('Mobile OTP verified successfully!');
      }
    }
  }, [externalOtpFill, generatedRegOtp, onNotify]);

  const refreshCaptcha = () => {
    setCaptcha(generateCaptchaCode());
    setCaptchaInput('');
  };

  const handleCountryChange = (newCountry: string) => {
    setRegCountry(newCountry);
    setRegState('');
    setRegDistrict('');
  };

  const handleStateChange = (newState: string) => {
    setRegState(newState);
    setRegDistrict('');
  };

  const handleSendLoginOtp = () => {
    const cleanMob = loginMobile.replace(/\D/g, '');
    if (cleanMob.length < 7) {
      setError('Please enter your registered mobile number to receive an OTP notification.');
      return;
    }
    const matched = findRegisteredUser(existingUsers, cleanMob);
    if (!matched) {
      setError('This mobile number is not registered yet. Please Create an Account first.');
      return;
    }
    setError('');
    const code = generateOtpCode();
    setGeneratedLoginOtp(code);
    onTriggerOtp({
      open: true,
      code,
      targetLabel: matched.country && matched.country !== 'India' ? cleanMob : `+91 ${cleanMob}`,
      context: 'login',
    });
  };

  const handleSendRegisterOtp = () => {
    if (!isValidPhoneForCountry(regMobile, regCountry)) {
      setError(
        regCountry === 'India'
          ? 'Please enter a valid 10-digit Indian mobile number first to generate OTP.'
          : 'Please enter a valid mobile number (7–15 digits) first to generate OTP.'
      );
      return;
    }
    setError('');
    const code = generateOtpCode();
    setGeneratedRegOtp(code);
    setRegOtpVerified(false);
    onTriggerOtp({
      open: true,
      code,
      targetLabel: regCountry === 'India' ? `+91 ${regMobile}` : `${regCountry} · ${regMobile}`,
      context: 'register',
    });
  };

  const handleVerifyRegOtp = () => {
    if (!generatedRegOtp) {
      setError('Click Send OTP first.');
      return;
    }
    if (regOtpInput.trim() === generatedRegOtp) {
      setRegOtpVerified(true);
      setError('');
      onNotify('Mobile OTP verified!');
    } else {
      setRegOtpVerified(false);
      setError('Invalid OTP entered. Check the OTP Notification popup.');
    }
  };

  const handlePublicLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const uid = normalizeLoginIdentifier(loginUser);
    const pwd = loginPass.trim();
    if (uid.length < 3) {
      setError('Please enter a valid Email, Mobile Number, or User ID.');
      return;
    }
    if (pwd.length < 4) {
      setError('Password must be at least 4 characters long.');
      return;
    }
    if (settings.otpRequiredForLogin) {
      if (!generatedLoginOtp) {
        setError('Admin has enabled OTP for login. Please enter your mobile and click Send OTP.');
        return;
      }
      if (loginOtpInput.trim() !== generatedLoginOtp) {
        setError('Entered OTP does not match the OTP Notification popup.');
        return;
      }
    }
    if (captchaInput.trim().toUpperCase() !== captcha) {
      setError('Invalid captcha code. Please try again.');
      refreshCaptcha();
      return;
    }

    const idKind = classifyLoginIdentifier(uid);
    if (idKind === 'invalid') {
      setError('Please enter a valid Email, Mobile Number (7–15 digits), or User ID.');
      return;
    }

    const allMatches = findRegisteredUsers(existingUsers, uid);
    if (idKind === 'mobile' && allMatches.length > 1) {
      setError('Is mobile number se kai User ID bane hue hain. Kripya apna User ID ya Email daal kar login karein.');
      return;
    }

    const matched = allMatches[0];
    if (matched) {
      const remMs = getUserLockRemainingMs(matched);
      if (remMs > 0) {
        const msg = `Account temporarily locked. Try again in ${formatRemainingDuration(remMs)}.`;
        setError(msg);
        showFloatingAlert('Login Temporarily Locked', msg, 'timer', 2000);
        return;
      }
      if (getEffectiveUserStatus(matched) === 'Blocked') {
        setError('This account is blocked by Admin. Please contact support.');
        return;
      }
    }

    let emailForAuth = matched?.email && isValidEmail(matched.email)
      ? matched.email.trim()
      : isValidEmail(uid)
      ? uid
      : '';

    if (isSupabaseConfigured) {
      setLoginLoading(true);
      try {
        if (!emailForAuth) {
          const lookupRes = await resolveLoginEmailFromSupabase(uid);
          if (!lookupRes.ok || !lookupRes.email) {
            setError(
              lookupRes.missingRpc
                ? 'Cross-device Mobile/User ID login needs the lookup function from supabase/schema.sql. Please log in with your registered Email for now.'
                : lookupRes.error || 'No account found with this Mobile Number or User ID. Please check or enter your registered Email.'
            );
            return;
          }
          emailForAuth = lookupRes.email;
        }
        const supaRes = await authenticateWithSupabaseAndLoadProfile({
          email: emailForAuth,
          password: pwd,
          localMatch: matched || undefined,
        });
        if (!supaRes.ok || !supaRes.user) {
          setError(
            supaRes.error?.toLowerCase().includes('invalid login credentials')
              ? 'Incorrect Email/Mobile/User ID or Password. Please verify your credentials or Register first.'
              : formatSupabaseSyncError(supaRes)
          );
          refreshCaptcha();
          return;
        }
        onLoginSuccess(supaRes.user, 'public', undefined, { skipSupabaseSignIn: true });
        onNotify(`Welcome back, ${supaRes.user.fullName}!`);
        return;
      } finally {
        setLoginLoading(false);
      }
    }

    if (!matched) {
      setError('Account not registered yet. Please register first to log in.');
      return;
    }
    if (matched.password && matched.password !== pwd) {
      setError('Incorrect password for this registered account.');
      return;
    }
    onLoginSuccess(matched, 'public');
    onNotify(`Welcome back, ${matched.fullName}!`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!settings.allowRegistrations) {
      showRegistrationsClosedPop();
      return;
    }

    if (regName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!regDob) {
      setError('Please select your Date of Birth.');
      return;
    }
    if (!regGender) {
      setError('Please select your Gender.');
      return;
    }
    if (!isValidPhoneForCountry(regMobile, regCountry)) {
      setError(
        regCountry === 'India'
          ? 'Please enter a valid 10-digit Indian mobile number.'
          : 'Please enter a valid phone number (7–15 digits).'
      );
      return;
    }
    if (!isValidEmail(regEmail)) {
      setError('Please enter a valid Email address.');
      return;
    }
    if (regUsername.trim().length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (!regCountry) {
      setError('Please select your Country.');
      return;
    }
    if (!regState.trim()) {
      setError(regCountry === 'India' ? 'Please select your State.' : 'Please enter your State / Province.');
      return;
    }
    if (!regDistrict.trim()) {
      setError(regCountry === 'India' ? 'Please select your District.' : 'Please enter your District / City.');
      return;
    }
    const cleanNewUser = regUsername.trim().replace(/^@+/, '').toLowerCase();
    const cleanNewEmail = regEmail.trim().toLowerCase();
    const dupUsername = existingUsers.some(
      (u) => u.username.trim().replace(/^@+/, '').toLowerCase() === cleanNewUser
    );
    if (dupUsername) {
      setError('Is User ID se pehle hi ek account bana hua hai. Ek User ID se sirf ek account ban sakta hai.');
      return;
    }
    const dupEmail = existingUsers.some(
      (u) => !u.profileEmailMissing && u.email.trim().toLowerCase() === cleanNewEmail
    );
    if (dupEmail) {
      setError('Is Email se pehle hi ek account bana hua hai. Ek Email se sirf ek account ban sakta hai.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (!regTerms) {
      setError('Please accept the Terms & Conditions to complete registration.');
      return;
    }
    if (generatedRegOtp && !regOtpVerified && regOtpInput.trim() !== generatedRegOtp) {
      setError('Please enter and verify the OTP shown in the OTP Notification popup.');
      return;
    }

    const todayStr = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const newUser: UserProfile = {
      id: `u-${Date.now()}`,
      fullName: regName.trim(),
      dob: regDob,
      gender: regGender,
      mobile: regMobile.trim(),
      email: regEmail.trim(),
      country: regCountry,
      state: regState.trim(),
      district: regDistrict.trim(),
      username: regUsername.trim(),
      password: regPassword,
      avatarType: regAvatarType,
      avatarValue: regAvatarValue,
      avatarBg: regAvatarBg,
      status: 'Active',
      registeredAt: todayStr,
      otpVerified: regOtpVerified || (Boolean(generatedRegOtp) && regOtpInput.trim() === generatedRegOtp),
    };

    setRegSaving(true);
    try {
      const saveRes = await onRegisterSuccess(newUser);
      if (!saveRes.ok && saveRes.error) {
        setError(`Saved locally, but Supabase save failed: ${saveRes.error}`);
        return;
      }
      setSuccess(
        saveRes.cloudSaved
          ? 'Registration complete & saved to Supabase! Please log in with your registered Email, User ID, or Mobile.'
          : 'Registration complete! Please log in with your registered Email, User ID, or Mobile.'
      );
      setLoginUser('');
      setLoginPass('');
      setTab('public');
      refreshCaptcha();
      onNotify(
        saveRes.cloudSaved
          ? `Account created & saved to Supabase for ${newUser.fullName}!`
          : `Account created for ${newUser.fullName}!`
      );
    } finally {
      setRegSaving(false);
    }
  };

  const handleOfficialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    const cleanId = offId.trim();
    const cleanPass = offPass;
    if (!cleanId || !cleanPass) {
      setError('Please enter Official Admin ID and Password.');
      return;
    }

    setOffLoading(true);
    try {
      const resp = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanId, password: cleanPass }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        token?: string;
        error?: string;
        admin?: {
          id: string;
          username: string;
          fullName: string;
          email: string;
          mobile: string;
          country: string;
          state: string;
          district: string;
        };
      };

      if (!resp.ok || !data.ok || !data.admin) {
        setError(data.error || 'Invalid Admin ID or Password. Access denied.');
        return;
      }

      const adminUser: UserProfile = {
        id: data.admin.id,
        fullName: data.admin.fullName,
        dob: '1990-01-01',
        gender: 'Male',
        mobile: data.admin.mobile,
        email: data.admin.email,
        country: data.admin.country,
        state: data.admin.state,
        district: data.admin.district,
        username: data.admin.username,
        password: '',
        avatarType: 'emoji',
        avatarValue: '👑',
        avatarBg: 'bg-blue-100',
        status: 'Active',
        registeredAt: '01 Jan 2026',
        otpVerified: true,
      };
      setOffPass('');
      onLoginSuccess(adminUser, 'official', data.token);
      onNotify('Admin Control Panel opened.');
    } catch {
      setError('Unable to verify Admin login right now. Please try again.');
    } finally {
      setOffLoading(false);
    }
  };

  const districtOptions = getDistrictsForState(regState);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-rose-50 via-slate-50 to-blue-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[1160px] rounded-3xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#d3121d] via-[#b91c1c] to-[#071A3D] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-white/5" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-extrabold tracking-wide text-[#d3121d] shadow-md mb-6">
              <span>RED ALL SERVICE</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-balance mb-3">
              One Portal.
              <br />
              All Solutions.
            </h1>
            <p className="text-rose-100 text-sm leading-relaxed max-w-sm">
              Direct official Aadhaar, PAN, Voter ID, Bihar RTPS &amp; Land services paired with
              55 real browser &amp; AI tools for PDF, Image, and Document work.
            </p>
          </div>

          <ul className="relative z-10 my-8 space-y-3.5 text-sm font-medium text-white/95">
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 shrink-0">
                <Zap className="h-4 w-4" />
              </span>
              Official Gov Portals (UIDAI, PAN, ECI, RTPS, Bihar Bhumi)
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 shrink-0">
                <Sparkles className="h-4 w-4" />
              </span>
              AI-Powered OCR, Hindi Typing, Resume &amp; Letter Generator
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 shrink-0">
                <Clock className="h-4 w-4" />
              </span>
              25 Built-In Emoji Avatars + Photo Upload &amp; 6-Digit OTP Popup
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 shrink-0">
                <FileText className="h-4 w-4" />
              </span>
              Full Admin Control Panel &amp; Transparent Policies
            </li>
          </ul>

          <div className="relative z-10 border-t border-white/20 pt-4 text-xs text-rose-100/90">
            © 2027 RED ALL SERVICE • Powered by RED SADOW
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between bg-white">
          <div>
            {/* Auth Mode Tabs */}
            <div
              role="tablist"
              aria-label="Authentication Mode"
              className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 mb-5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'public'}
                onClick={() => {
                  setTab('public');
                  setError('');
                  setSuccess('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'public'
                    ? 'bg-white text-[#d3121d] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <User className="h-3.5 w-3.5" /> Public Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => {
                  if (!settings.allowRegistrations) {
                    showRegistrationsClosedPop();
                    return;
                  }
                  setTab('register');
                  setError('');
                  setSuccess('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'register'
                    ? 'bg-white text-[#d3121d] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" /> Register
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'official'}
                onClick={() => {
                  setTab('official');
                  setError('');
                  setSuccess('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  tab === 'official'
                    ? 'bg-[#071A3D] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Official
              </button>
            </div>

            <div className="mb-4">
              {tab !== 'public' && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('public');
                    setError('');
                    setSuccess('');
                  }}
                  className="mb-2.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 hover:text-[#071A3D] transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Login</span>
                </button>
              )}
              <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                {tab === 'public'
                  ? 'Welcome Back'
                  : tab === 'register'
                  ? 'Create Account'
                  : 'Official Admin Login'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {tab === 'public'
                  ? 'Sign in with your Email, Mobile Number, or User ID directly via Supabase Auth.'
                  : tab === 'register'
                  ? 'Create your account with Country (A–Z), State & District, photo or 25 emojis, and OTP notification.'
                  : 'Authorized personnel access to the RED ALL SERVICE Admin Control Panel.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl bg-white border-2 border-red-500 px-3.5 py-2.5 text-xs font-bold text-red-600 shadow-sm"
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
            {success && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#0B2D6E] border-2 border-blue-400 px-3.5 py-2.5 text-xs font-bold text-emerald-300 shadow-sm"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                <div>
                  <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-400">
                    Success
                  </span>
                  <span>{success}</span>
                </div>
              </div>
            )}

            {/* PUBLIC LOGIN */}
            {tab === 'public' && (
              <form onSubmit={handlePublicLogin} className="space-y-3.5">
                <div>
                  <label htmlFor="login-uid" className="block text-xs font-bold text-slate-700 mb-1">
                    Email / Mobile Number / User ID *
                  </label>
                  <div className="relative">
                    <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-uid"
                      type="text"
                      value={loginUser}
                      onChange={(e) => setLoginUser(e.target.value)}
                      placeholder="e.g. you@gmail.com, 9876543210 or user_id"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="login-pass" className="block text-xs font-bold text-slate-700">
                      Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setSuccess('');
                        setForgotOpen(true);
                      }}
                      className="text-xs font-bold text-[#d3121d] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="login-pass"
                      type={loginShowPass ? 'text' : 'password'}
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setLoginShowPass((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {loginShowPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {settings.otpRequiredForLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="login-mobile" className="block text-xs font-bold text-slate-700 mb-1">
                        Mobile Number *
                      </label>
                      <div className="relative">
                        <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-mobile"
                          type="tel"
                          maxLength={10}
                          value={loginMobile}
                          onChange={(e) => setLoginMobile(e.target.value.replace(/\D/g, ''))}
                          placeholder="10-digit mobile"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="login-otp" className="block text-xs font-bold text-slate-700 mb-1">
                        OTP (6-digit) *
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="login-otp"
                          type="text"
                          maxLength={6}
                          value={loginOtpInput}
                          onChange={(e) => setLoginOtpInput(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono font-bold text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={handleSendLoginOtp}
                          className="rounded-xl bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0f2d63] transition-colors whitespace-nowrap shrink-0"
                        >
                          Send OTP
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="login-captcha" className="block text-xs font-bold text-slate-700 mb-1">
                    Security Captcha *
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="select-none rounded-xl border border-dashed border-[#d3121d] bg-rose-50 px-4 py-2 font-mono text-base font-extrabold tracking-[0.22em] text-[#991b1b]">
                      {captcha}
                    </div>
                    <button
                      type="button"
                      onClick={refreshCaptcha}
                      aria-label="Refresh captcha"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
                    >
                      <RotateCw className="h-4 w-4" />
                    </button>
                    <input
                      id="login-captcha"
                      type="text"
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      placeholder="Enter code"
                      required
                      className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono uppercase text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 space-y-2.5">
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#d3121d] px-4 py-3 text-sm font-bold text-white shadow-md hover:bg-[#b00e17] transition-colors disabled:opacity-60"
                  >
                    <span>{loginLoading ? 'Signing in...' : 'Login · Sign In'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!settings.allowRegistrations) {
                        showRegistrationsClosedPop();
                        return;
                      }
                      setTab('register');
                      setError('');
                      setSuccess('');
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#071A3D] hover:bg-slate-200 transition-colors"
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>New User? Create an Account First</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSupportOpen(true)}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs font-bold text-[#0044CC] hover:bg-blue-100 transition-colors"
                  >
                    <Headset className="h-4 w-4" />
                    <span>Help / Support (AI + Admin Chat)</span>
                  </button>
                </div>
              </form>
            )}

            {/* REGISTER (ALL 12 FIELDS + 25 EMOJIS + PHOTO + 2x2 OTP) */}
            {tab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1">
                      1. Full Name *
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Enter full name"
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-dob" className="block text-xs font-bold text-slate-700 mb-1">
                      2. Date of Birth *
                    </label>
                    <div className="relative">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-dob"
                        type="date"
                        value={regDob}
                        onChange={(e) => setRegDob(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-gender" className="block text-xs font-bold text-slate-700 mb-1">
                      3. Gender *
                    </label>
                    <select
                      id="reg-gender"
                      value={regGender}
                      onChange={(e) => setRegGender(e.target.value as 'Male' | 'Female' | 'Other' | '')}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reg-mobile" className="block text-xs font-bold text-slate-700 mb-1">
                      4. Mobile Number *
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="reg-mobile"
                        type="tel"
                        maxLength={regCountry === 'India' ? 10 : 15}
                        value={regMobile}
                        onChange={(e) => {
                          setRegMobile(e.target.value.replace(/\D/g, ''));
                          setRegOtpVerified(false);
                        }}
                        placeholder={regCountry === 'India' ? '10-digit mobile' : 'Mobile number'}
                        required
                        className="w-full min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleSendRegisterOtp}
                        className="rounded-lg bg-[#071A3D] px-2.5 py-2 text-[11px] font-bold text-white hover:bg-[#0f2d63] whitespace-nowrap shrink-0"
                      >
                        Send OTP
                      </button>
                    </div>
                  </div>
                </div>

                {/* OTP Verification Row inside Register */}
                <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-2.5 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#071A3D]">OTP Verify:</span>
                  <input
                    type="text"
                    maxLength={6}
                    aria-label="Registration OTP"
                    value={regOtpInput}
                    onChange={(e) => setRegOtpInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit OTP"
                    className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-bold tabular-nums focus:border-[#d3121d] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyRegOtp}
                    className="rounded-lg bg-[#0044CC] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003399]"
                  >
                    Verify
                  </button>
                  {regOtpVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700 mb-1">
                      5. Email Address *
                    </label>
                    <div className="relative">
                      <Mail className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="reg-email"
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="example@email.com"
                        required
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-username" className="block text-xs font-bold text-slate-700 mb-1">
                      6. Username *
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="Choose username"
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-country" className="block text-xs font-bold text-slate-700 mb-1">
                    Country (A–Z) *
                  </label>
                  <select
                    id="reg-country"
                    value={regCountry}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    required
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                  >
                    <option value="">Select Country</option>
                    {COUNTRIES_A_TO_Z.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-state" className="block text-xs font-bold text-slate-700 mb-1">
                      {regCountry === 'India' ? 'State / UT *' : 'State / Province *'}
                    </label>
                    {regCountry === 'India' ? (
                      <select
                        id="reg-state"
                        value={regState}
                        onChange={(e) => handleStateChange(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      >
                        <option value="">Select State / UT</option>
                        {INDIA_STATES_A_TO_Z.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="reg-state"
                        type="text"
                        value={regState}
                        onChange={(e) => setRegState(e.target.value)}
                        placeholder={regCountry ? 'Enter state / province' : 'Select country first'}
                        required
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      />
                    )}
                  </div>
                  <div>
                    <label htmlFor="reg-district" className="block text-xs font-bold text-slate-700 mb-1">
                      {regCountry === 'India' ? 'District *' : 'District / City *'}
                    </label>
                    <div className="relative">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      {regCountry === 'India' ? (
                        <select
                          id="reg-district"
                          value={regDistrict}
                          onChange={(e) => setRegDistrict(e.target.value)}
                          required
                          disabled={!regState}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none disabled:opacity-60"
                        >
                          <option value="">{regState ? 'Select District' : 'Select State first'}</option>
                          {districtOptions.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id="reg-district"
                          type="text"
                          value={regDistrict}
                          onChange={(e) => setRegDistrict(e.target.value)}
                          placeholder={regCountry ? 'Enter district / city' : 'Select country first'}
                          required
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-bold text-slate-700 mb-1">
                      9. Create Password *
                    </label>
                    <div className="relative">
                      <input
                        id="reg-pass"
                        type={regShowPass ? 'text' : 'password'}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        minLength={6}
                        required
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 pr-9 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setRegShowPass((v) => !v)}
                        aria-label="Toggle register password"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        {regShowPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-cpass" className="block text-xs font-bold text-slate-700 mb-1">
                      10. Confirm Password *
                    </label>
                    <input
                      id="reg-cpass"
                      type="password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {/* 11. Profile Photo + 25 Built-In Emojis */}
                <div className="rounded-xl border border-slate-200 p-3 bg-white">
                  <p className="text-xs font-bold text-slate-700 mb-2">
                    11. Profile Photo (Upload Image OR Pick from 25 Emojis)
                  </p>
                  <AvatarPicker
                    compact
                    avatarType={regAvatarType}
                    avatarValue={regAvatarValue}
                    avatarBg={regAvatarBg}
                    onChange={(type, val, bg) => {
                      setRegAvatarType(type);
                      setRegAvatarValue(val);
                      setRegAvatarBg(bg);
                    }}
                  />
                </div>

                {/* 12. Terms & Conditions */}
                <label className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regTerms}
                    onChange={(e) => setRegTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#d3121d] shrink-0"
                  />
                  <span>
                    12. I agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setTermsOpen(true)}
                      className="font-bold text-[#d3121d] underline"
                    >
                      Terms &amp; Conditions
                    </button>{' '}
                    and Privacy Policy of RED ALL SERVICE.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={regSaving}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#d3121d] py-3 text-sm font-bold text-white shadow-md hover:bg-[#b00e17] transition-colors disabled:opacity-60"
                >
                  <UserPlus className="h-4 w-4" /> {regSaving ? 'Saving to Supabase...' : 'Create Account'}
                </button>
              </form>
            )}

            {/* OFFICIAL ADMIN LOGIN */}
            {tab === 'official' && (
              <form onSubmit={handleOfficialLogin} className="space-y-4">
                <div>
                  <label htmlFor="off-id" className="block text-xs font-bold text-slate-700 mb-1">
                    Official ID / Email
                  </label>
                  <div className="relative">
                    <ShieldCheck className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="off-id"
                      type="text"
                      value={offId}
                      onChange={(e) => setOffId(e.target.value)}
                      placeholder="Enter Admin ID"
                      required
                      autoComplete="username"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-[#071A3D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="off-pass" className="block text-xs font-bold text-slate-700 mb-1">
                    Official Password
                  </label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="off-pass"
                      type={offShowPass ? 'text' : 'password'}
                      value={offPass}
                      onChange={(e) => setOffPass(e.target.value)}
                      placeholder="Enter official password"
                      required
                      autoComplete="current-password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-10 text-sm text-slate-900 focus:border-[#071A3D] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setOffShowPass((v) => !v)}
                      aria-label="Toggle official password"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {offShowPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={offLoading}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#071A3D] py-3 text-sm font-bold text-white shadow-md hover:bg-[#0e2d66] transition-colors disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>{offLoading ? 'Verifying...' : 'Open Admin Control Panel'}</span>
                </button>
              </form>
            )}
          </div>

          {tab === 'public' && (
            <div className="mt-5 rounded-xl bg-slate-50 border border-dashed border-slate-300 px-3 py-2.5 text-center text-xs text-slate-600">
              Only registered accounts can log in. Register once to access all citizen services &amp; Admin Support.
            </div>
          )}
        </div>
      </div>

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => {
          setRegTerms(true);
          setTermsOpen(false);
          onNotify('Terms & Conditions accepted!');
        }}
      />

      <FloatingAlertPop
        open={alertPop.open}
        title={alertPop.title}
        message={alertPop.message}
        tone={alertPop.tone}
        onClose={() => {
          if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
          setAlertPop((prev) => ({ ...prev, open: false }));
        }}
      />

      <ForgotPasswordModal
        open={forgotOpen}
        existingUsers={existingUsers}
        initialIdentifier={loginUser.trim()}
        passwordLocked={
          settings.securityLocks.lockPassword || settings.securityLocks.lockEntireProfile
        }
        externalOtpFill={externalOtpFill}
        onTriggerOtp={onTriggerOtp}
        onResetSuccess={(user, newPassword) => {
          onResetPassword(user.id, newPassword);
          setForgotOpen(false);
          setTab('public');
          setLoginUser(user.username);
          setLoginPass('');
          setError('');
          setSuccess(`Password updated for @${user.username}! Please log in with your new password.`);
          refreshCaptcha();
          onNotify(`Password updated for @${user.username}!`);
        }}
        onClose={() => setForgotOpen(false)}
        onNotify={onNotify}
      />

      <LoginHelpSupportModal
        open={supportOpen}
        existingUsers={existingUsers}
        settings={settings}
        chatMessages={chatMessages}
        initialIdentifier={loginUser.trim()}
        onSendChatMessage={onSendSupportChatMessage}
        onClose={() => setSupportOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
}
