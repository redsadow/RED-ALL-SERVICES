import React from 'react';
import {
  User,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Edit3,
  Save,
  CheckCircle2,
  ShieldCheck,
  X,
  Lock,
  AlertCircle,
} from 'lucide-react';
import {
  ApplicationRecord,
  AvatarType,
  EditableProfileFieldKey,
  SecurityLocks,
  UserProfile,
} from '../../types/portal';
import { COUNTRIES_A_TO_Z, INDIA_STATES_A_TO_Z } from '../../data/locations';
import {
  getDistrictsForState,
  getIncompleteProfileFields,
  getUserDisplayName,
  isSyntheticAuthEmail,
  isValidEmail,
  isValidPhoneForCountry,
  PROFILE_FIELD_LABELS,
} from '../../utils/portalLogic';
import { AvatarPicker } from '../AvatarPicker';
import { UserAvatar } from '../UserAvatar';

interface PublicProfileSectionProps {
  user: UserProfile;
  securityLocks: SecurityLocks;
  pendingApplications?: ApplicationRecord[];
  onSave: (updated: UserProfile) => void;
  onGoToPassword: () => void;
  onOpenApplications?: () => void;
}

export function PublicProfileSection({
  user,
  securityLocks,
  pendingApplications = [],
  onSave,
  onGoToPassword,
  onOpenApplications,
}: PublicProfileSectionProps) {
  const allLocked = securityLocks.lockEntireProfile;
  const photoLocked = allLocked || securityLocks.lockProfilePhoto;
  const nameLocked = allLocked || securityLocks.lockFullName;
  const usernameLocked = allLocked || securityLocks.lockUsername;
  const mobileLocked = allLocked || securityLocks.lockMobile;
  const dobLocked = allLocked || securityLocks.lockDob;
  const emailLocked = allLocked || securityLocks.lockEmail;
  const genderLocked = allLocked || securityLocks.lockGender;
  const addressLocked = allLocked || securityLocks.lockAddress;
  const passwordLocked = allLocked || securityLocks.lockPassword;

  const missingFields = React.useMemo(() => getIncompleteProfileFields(user), [user]);
  const missingSet = React.useMemo(() => new Set<EditableProfileFieldKey>(missingFields), [missingFields]);

  // Fields currently awaiting Admin verification via RUC/2027/xxxx
  const pendingFieldSet = React.useMemo(() => {
    const s = new Set<EditableProfileFieldKey>();
    for (const app of pendingApplications) {
      if (app.status === 'AI Check' || app.status === 'Admin Review' || app.status === 'Submitted') {
        for (const c of app.changes || []) {
          s.add(c.field);
        }
      }
    }
    return s;
  }, [pendingApplications]);

  const visibleEmail =
    user.profileEmailMissing || isSyntheticAuthEmail(user.email) ? '' : user.email;

  const [editing, setEditing] = React.useState(false);
  const [fullName, setFullName] = React.useState(user.fullName);
  const [dob, setDob] = React.useState(user.dob);
  const [gender, setGender] = React.useState(user.gender);
  const [mobile, setMobile] = React.useState(user.mobile);
  const [email, setEmail] = React.useState(visibleEmail);
  const [username, setUsername] = React.useState(user.username);
  const [country, setCountry] = React.useState(user.country || '');
  const [stateVal, setStateVal] = React.useState(user.state || '');
  const [district, setDistrict] = React.useState(user.district || '');
  const [avatarType, setAvatarType] = React.useState<AvatarType>(user.avatarType);
  const [avatarValue, setAvatarValue] = React.useState(user.avatarValue);
  const [avatarBg, setAvatarBg] = React.useState(user.avatarBg);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setFullName(user.fullName);
    setDob(user.dob);
    setGender(user.gender);
    setMobile(user.mobile);
    setEmail(user.profileEmailMissing || isSyntheticAuthEmail(user.email) ? '' : user.email);
    setUsername(user.username);
    setCountry(user.country || '');
    setStateVal(user.state || '');
    setDistrict(user.district || '');
    setAvatarType(user.avatarType);
    setAvatarValue(user.avatarValue);
    setAvatarBg(user.avatarBg);
    setError('');
  }, [user]);

  const districts = getDistrictsForState(stateVal);
  const displayName = getUserDisplayName(user);

  const handleCancel = () => {
    setFullName(user.fullName);
    setDob(user.dob);
    setGender(user.gender);
    setMobile(user.mobile);
    setEmail(visibleEmail);
    setUsername(user.username);
    setCountry(user.country || '');
    setStateVal(user.state || '');
    setDistrict(user.district || '');
    setAvatarType(user.avatarType);
    setAvatarValue(user.avatarValue);
    setAvatarBg(user.avatarBg);
    setError('');
    setEditing(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (allLocked) {
      setError('Profile editing is locked by Admin.');
      return;
    }
    const nextName = nameLocked ? user.fullName : fullName.trim();
    const nextMobile = mobileLocked ? user.mobile : mobile.trim();
    const nextEmail = emailLocked ? visibleEmail : email.trim();
    const nextUsername = usernameLocked ? user.username : username.trim();
    const nextCountry = addressLocked ? (user.country || '') : country;
    const nextState = addressLocked ? (user.state || '') : stateVal.trim();
    const nextDistrict = addressLocked ? (user.district || '') : district.trim();

    if (!mobileLocked && nextMobile && !isValidPhoneForCountry(nextMobile, nextCountry || 'India')) {
      setError(
        !nextCountry || nextCountry === 'India'
          ? 'Please enter a valid 10-digit Indian mobile number.'
          : 'Please enter a valid phone number (7–15 digits).'
      );
      return;
    }
    if (!emailLocked && nextEmail && !isValidEmail(nextEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!usernameLocked && !nextUsername) {
      setError('Username is required.');
      return;
    }

    onSave({
      ...user,
      fullName: nextName,
      dob: dobLocked ? user.dob : dob,
      gender: genderLocked ? user.gender : gender,
      mobile: nextMobile,
      email: nextEmail,
      profileEmailMissing: !nextEmail,
      username: nextUsername,
      country: nextCountry,
      state: nextState,
      district: nextDistrict,
      avatarType: photoLocked ? user.avatarType : avatarType,
      avatarValue: photoLocked ? user.avatarValue : avatarValue,
      avatarBg: photoLocked ? user.avatarBg : avatarBg,
    });
    setEditing(false);
  };

  return (
    <div className="space-y-5">
      {/* Header Summary Card */}
      <div className="rounded-2xl bg-gradient-to-r from-[#071A3D] via-[#0B2960] to-[#123B82] p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <UserAvatar
                avatarType={avatarType}
                avatarValue={avatarValue}
                avatarBg={avatarBg}
                alt={displayName}
                sizeClass="h-16 w-16 sm:h-20 sm:w-20 shrink-0 ring-4 ring-white/20"
                textClass="text-4xl"
              />
              {missingFields.length > 0 && (
                <span
                  title="Profile incomplete"
                  className="absolute top-0 right-0 h-4 w-4 rounded-full bg-[#ef4444] ring-2 ring-[#071A3D] animate-pulse"
                />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-black truncate">{displayName}</h2>
              <p className="text-xs sm:text-sm text-slate-200 truncate">
                @{user.username} · {user.isDemo ? 'Demo Account' : 'Registered Citizen'}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-300/30 px-2 py-0.5 text-emerald-100">
                  <CheckCircle2 className="h-3 w-3" /> {user.status}
                </span>
                {user.otpVerified && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 border border-sky-300/30 px-2 py-0.5 text-sky-100">
                    <ShieldCheck className="h-3 w-3" /> OTP Verified
                  </span>
                )}
                {missingFields.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-500/90 px-2 py-0.5 text-white font-bold">
                    <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                    {missingFields.length} Field(s) Incomplete
                  </span>
                )}
                <span className="text-slate-300">Joined {user.registeredAt}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {!editing ? (
              <>
                <button
                  type="button"
                  disabled={allLocked}
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#b00e17] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {allLocked ? <Lock className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />}
                  <span>{allLocked ? 'Profile Locked' : 'Edit Profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToPassword}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-colors"
                >
                  {passwordLocked && <Lock className="h-3.5 w-3.5" />}
                  <span>Change Password</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/20 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition-colors"
              >
                <X className="h-4 w-4" /> Cancel Edit
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Incomplete Profile Alert Banner */}
      {missingFields.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl bg-white border-2 border-red-500 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-red-600">
                Profile Adhura Hai — Kripya Ye Details Bharein
              </p>
              <p className="text-xs font-bold text-red-600 mt-0.5">
                Missing: {missingFields.map((f) => PROFILE_FIELD_LABELS[f]).join(', ')}
              </p>
            </div>
          </div>
          {!editing && !allLocked && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="self-start sm:self-center shrink-0 rounded-xl bg-[#d3121d] px-4 py-2 text-xs font-bold text-white hover:bg-[#b00e17]"
            >
              Fill Now
            </button>
          )}
        </div>
      )}

      {/* Pending Change Applications Banner */}
      {pendingFieldSet.size > 0 && (
        <div className="rounded-xl bg-[#0B2D6E] border-2 border-blue-400 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-emerald-300 text-xs font-bold shadow-sm">
          <span>
            Aapke {pendingFieldSet.size} profile field update request(s) verification me hain (My Applications me Slip &amp; Status dekhein).
          </span>
          {onOpenApplications && (
            <button
              type="button"
              onClick={onOpenApplications}
              className="rounded-lg bg-white text-[#0B2D6E] px-3 py-1.5 text-[11px] font-black hover:bg-blue-50"
            >
              Open My Applications
            </button>
          )}
        </div>
      )}

      {/* View Mode or Edit Mode */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs p-5 sm:p-6">
        {!editing ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Personal Details</h3>
                <p className="text-xs text-slate-500">
                  Red dot = field khali hai. Password aur Photo chhor kar koi bhi badlav My Applications (RUC/2027/xxxx) me jata hai.
                </p>
              </div>
              {allLocked ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <Lock className="h-3 w-3" /> Locked by Admin
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="text-xs font-bold text-[#d3121d] hover:underline"
                >
                  Edit Details
                </button>
              )}
            </div>

            {allLocked && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-800 flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Admin has locked entire profile editing. Contact Admin Support to request changes.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <ProfileDetail
                icon={<User className="h-4 w-4 text-[#0044CC]" />}
                label="Full Name"
                value={user.fullName || ''}
                missing={missingSet.has('fullName')}
                pending={pendingFieldSet.has('fullName')}
              />
              <ProfileDetail
                icon={<Calendar className="h-4 w-4 text-[#0044CC]" />}
                label="Date of Birth"
                value={user.dob || ''}
                missing={missingSet.has('dob')}
                pending={pendingFieldSet.has('dob')}
              />
              <ProfileDetail
                icon={<User className="h-4 w-4 text-[#0044CC]" />}
                label="Gender"
                value={user.gender || ''}
                missing={missingSet.has('gender')}
                pending={pendingFieldSet.has('gender')}
              />
              <ProfileDetail
                icon={<Phone className="h-4 w-4 text-[#0044CC]" />}
                label="Mobile Number"
                value={user.mobile || ''}
                mono
                missing={missingSet.has('mobile')}
                pending={pendingFieldSet.has('mobile')}
              />
              <ProfileDetail
                icon={<Mail className="h-4 w-4 text-[#0044CC]" />}
                label="Email Address"
                value={visibleEmail}
                missing={missingSet.has('email')}
                pending={pendingFieldSet.has('email')}
              />
              <ProfileDetail
                icon={<User className="h-4 w-4 text-[#0044CC]" />}
                label="User ID"
                value={user.username ? `@${user.username}` : ''}
                missing={missingSet.has('username')}
                pending={pendingFieldSet.has('username')}
              />
              <ProfileDetail
                icon={<MapPin className="h-4 w-4 text-[#0044CC]" />}
                label="Country"
                value={user.country || ''}
                missing={missingSet.has('country')}
                pending={pendingFieldSet.has('country')}
              />
              <ProfileDetail
                icon={<MapPin className="h-4 w-4 text-[#0044CC]" />}
                label={user.country && user.country !== 'India' ? 'State / Province' : 'State / UT'}
                value={user.state || ''}
                missing={missingSet.has('state')}
                pending={pendingFieldSet.has('state')}
              />
              <ProfileDetail
                icon={<MapPin className="h-4 w-4 text-[#0044CC]" />}
                label={user.country && user.country !== 'India' ? 'District / City' : 'District'}
                value={user.district || ''}
                missing={missingSet.has('district')}
                pending={pendingFieldSet.has('district')}
              />
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">Edit Profile &amp; Photo</h3>
              <p className="text-xs text-slate-500">
                Photo turant update hogi. Baaki koi bhi field badalne par automatic <strong>RUC/2027/xxxx</strong> Application Slip banega aur 2-min AI Check ke baad Admin Review me jayega.
              </p>
            </div>

            {error && (
              <div className="rounded-xl bg-white border-2 border-red-500 px-3.5 py-2.5 text-xs font-bold text-red-600">
                {error}
              </div>
            )}

            <div className={`rounded-xl border border-slate-200 p-4 bg-slate-50/70 ${photoLocked ? 'opacity-60 pointer-events-none' : ''}`}>
              <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                <span>Profile Photo / 25 Built-In Emojis (Updates Directly)</span>
                {photoLocked && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    <Lock className="h-2.5 w-2.5" /> Locked
                  </span>
                )}
              </p>
              <AvatarPicker
                compact
                avatarType={avatarType}
                avatarValue={avatarValue}
                avatarBg={avatarBg}
                onChange={(t, v, bg) => {
                  if (photoLocked) return;
                  setAvatarType(t);
                  setAvatarValue(v);
                  setAvatarBg(bg);
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Full Name" locked={nameLocked} missing={missingSet.has('fullName')}>
                <input
                  value={fullName}
                  disabled={nameLocked}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </Field>
              <Field label="Date of Birth" locked={dobLocked} missing={missingSet.has('dob')}>
                <input
                  type="date"
                  value={dob}
                  disabled={dobLocked}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </Field>
              <Field label="Gender" locked={genderLocked} missing={missingSet.has('gender')}>
                <select
                  value={gender}
                  disabled={genderLocked}
                  onChange={(e) => setGender(e.target.value as UserProfile['gender'])}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </Field>
              <Field label="Mobile Number" locked={mobileLocked} missing={missingSet.has('mobile')}>
                <input
                  value={mobile}
                  disabled={mobileLocked}
                  maxLength={15}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="10-digit mobile"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </Field>
              <Field label="Email Address" locked={emailLocked} missing={missingSet.has('email')}>
                <input
                  type="email"
                  value={email}
                  disabled={emailLocked}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </Field>
              <Field label="User ID" locked={usernameLocked} missing={missingSet.has('username')}>
                <input
                  value={username}
                  disabled={usernameLocked}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
              </Field>
              <Field label="Country (A–Z)" locked={addressLocked} missing={missingSet.has('country')}>
                <select
                  value={country}
                  disabled={addressLocked}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setCountry(nextCountry);
                    setStateVal('');
                    setDistrict('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                >
                  <option value="">Select Country</option>
                  {COUNTRIES_A_TO_Z.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={country === 'India' ? 'State / UT' : 'State / Province'}
                locked={addressLocked}
                missing={missingSet.has('state')}
              >
                {!country || country === 'India' ? (
                  <select
                    value={stateVal}
                    disabled={addressLocked}
                    onChange={(e) => {
                      setStateVal(e.target.value);
                      setDistrict('');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    <option value="">Select State / UT</option>
                    {INDIA_STATES_A_TO_Z.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={stateVal}
                    disabled={addressLocked}
                    onChange={(e) => setStateVal(e.target.value)}
                    placeholder="Enter state / province"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                )}
              </Field>
              <Field
                label={country === 'India' ? 'District' : 'District / City'}
                locked={addressLocked}
                missing={missingSet.has('district')}
              >
                {!country || country === 'India' ? (
                  <select
                    value={district}
                    disabled={addressLocked}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    <option value="">Select District</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={district}
                    disabled={addressLocked}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Enter district / city"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                )}
              </Field>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCancel}
                className="rounded-xl bg-slate-200 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#b00e17]"
              >
                <Save className="h-4 w-4" /> Submit Profile Update
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function ProfileDetail({
  icon,
  label,
  value,
  mono,
  missing,
  pending,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  missing?: boolean;
  pending?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border px-3.5 py-3 ${
        missing
          ? 'border-red-300 bg-red-50/50'
          : pending
          ? 'border-blue-300 bg-blue-50/40'
          : 'border-slate-200 bg-slate-50/70'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
        <span className="flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
        </span>
        {missing && (
          <span
            className="inline-flex items-center gap-1 text-[10px] font-black text-red-600"
            title="Yeh detail abhi nahi bhari hui hai"
          >
            <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
            Missing
          </span>
        )}
        {!missing && pending && (
          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-black text-[#0B2D6E] uppercase">
            Pending
          </span>
        )}
      </div>
      <div
        className={`text-sm font-bold mt-1 break-all ${mono ? 'font-mono tabular-nums' : ''} ${
          missing ? 'text-red-500 italic' : 'text-slate-900'
        }`}
      >
        {value || 'Not filled — कृपया भरें'}
      </div>
    </div>
  );
}

function Field({
  label,
  locked,
  missing,
  children,
}: {
  label: string;
  locked?: boolean;
  missing?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1">
        <span>{label}</span>
        {missing && (
          <span
            className="h-2 w-2 rounded-full bg-red-600 animate-pulse shrink-0"
            title="Yeh field bharna baki hai"
          />
        )}
        {locked && (
          <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
            <Lock className="h-2.5 w-2.5" /> Locked
          </span>
        )}
      </label>
      {children}
    </div>
  );
}
