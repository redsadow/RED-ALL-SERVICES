import React from 'react';
import { ArrowLeft, X, Save, Edit3, CheckCircle2, User, Mail, Phone, MapPin, Calendar } from 'lucide-react';
import { AvatarType, UserProfile } from '../types/portal';
import { STATE_DISTRICT_MAP } from '../data/constants';
import { getDistrictsForState } from '../utils/portalLogic';
import { AvatarPicker } from './AvatarPicker';
import { UserAvatar } from './UserAvatar';

interface ProfileModalProps {
  open: boolean;
  user: UserProfile;
  initialEdit?: boolean;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
}

export function ProfileModal({
  open,
  user,
  initialEdit = false,
  onClose,
  onSave,
}: ProfileModalProps) {
  const [editing, setEditing] = React.useState(initialEdit);
  const [fullName, setFullName] = React.useState(user.fullName);
  const [dob, setDob] = React.useState(user.dob);
  const [gender, setGender] = React.useState(user.gender);
  const [mobile, setMobile] = React.useState(user.mobile);
  const [email, setEmail] = React.useState(user.email);
  const [username, setUsername] = React.useState(user.username);
  const [stateVal, setStateVal] = React.useState(user.state);
  const [district, setDistrict] = React.useState(user.district);
  const [password, setPassword] = React.useState(user.password);
  const [avatarType, setAvatarType] = React.useState<AvatarType>(user.avatarType);
  const [avatarValue, setAvatarValue] = React.useState(user.avatarValue);
  const [avatarBg, setAvatarBg] = React.useState(user.avatarBg);

  React.useEffect(() => {
    if (!open) return;
    setEditing(initialEdit);
    setFullName(user.fullName);
    setDob(user.dob);
    setGender(user.gender);
    setMobile(user.mobile);
    setEmail(user.email);
    setUsername(user.username);
    setStateVal(user.state);
    setDistrict(user.district);
    setPassword(user.password);
    setAvatarType(user.avatarType);
    setAvatarValue(user.avatarValue);
    setAvatarBg(user.avatarBg);
  }, [open, user, initialEdit]);

  if (!open) return null;

  const districts = getDistrictsForState(stateVal);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...user,
      fullName: fullName.trim() || user.fullName,
      dob,
      gender,
      mobile: mobile.trim(),
      email: email.trim(),
      username: username.trim(),
      state: stateVal,
      district,
      password,
      avatarType,
      avatarValue,
      avatarBg,
    });
    setEditing(false);
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-label="User Profile"
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 bg-[#071A3D] px-4 sm:px-6 py-3.5 sm:py-4 text-white">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => (editing ? setEditing(false) : onClose())}
              aria-label="Back"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2 py-1.5 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <UserAvatar
              avatarType={avatarType}
              avatarValue={avatarValue}
              avatarBg={avatarBg}
              alt={fullName}
              sizeClass="h-10 w-10 sm:h-11 sm:w-11 shrink-0"
              textClass="text-2xl"
            />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold leading-tight truncate">{fullName}</h3>
              <p className="text-xs text-slate-300 truncate">
                @{username} · {user.isDemo ? 'Demo Account' : 'Registered Member'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#d3121d] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-white hover:bg-[#b00e17] whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5 shrink-0" />
                <span>Edit Profile</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile modal"
              className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto">
          {!editing ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Status: {user.status}
                </span>
                {user.otpVerified && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-blue-700">
                    OTP Verified
                  </span>
                )}
                <span>Joined: {user.registeredAt}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <DetailRow icon={<User className="h-4 w-4 text-[#0044CC]" />} label="Full Name" value={user.fullName} />
                <DetailRow icon={<Calendar className="h-4 w-4 text-[#0044CC]" />} label="Date of Birth" value={user.dob || '—'} />
                <DetailRow icon={<User className="h-4 w-4 text-[#0044CC]" />} label="Gender" value={user.gender || '—'} />
                <DetailRow icon={<Phone className="h-4 w-4 text-[#0044CC]" />} label="Mobile Number" value={user.mobile || '—'} mono />
                <DetailRow icon={<Mail className="h-4 w-4 text-[#0044CC]" />} label="Email Address" value={user.email || '—'} />
                <DetailRow icon={<User className="h-4 w-4 text-[#0044CC]" />} label="Username" value={user.username} />
                <DetailRow icon={<MapPin className="h-4 w-4 text-[#0044CC]" />} label="State" value={user.state || '—'} />
                <DetailRow icon={<MapPin className="h-4 w-4 text-[#0044CC]" />} label="District" value={user.district || '—'} />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-4 py-2 text-xs font-bold text-white hover:bg-[#003399]"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit All Details &amp; Photo
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70">
                <p className="text-xs font-bold text-slate-700 mb-2">
                  Change Profile Photo or Pick from 25 Emojis
                </p>
                <AvatarPicker
                  compact
                  avatarType={avatarType}
                  avatarValue={avatarValue}
                  avatarBg={avatarBg}
                  onChange={(t, v, bg) => {
                    setAvatarType(t);
                    setAvatarValue(v);
                    setAvatarBg(bg);
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="Full Name">
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </Field>
                <Field label="Date of Birth">
                  <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </Field>
                <Field label="Gender">
                  <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other' | '')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </Field>
                <Field label="Mobile Number">
                  <input value={mobile} maxLength={10} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
                </Field>
                <Field label="Email Address">
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </Field>
                <Field label="Username">
                  <input value={username} onChange={(e) => setUsername(e.target.value)} required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </Field>
                <Field label="State">
                  <select
                    value={stateVal}
                    onChange={(e) => {
                      const next = e.target.value;
                      setStateVal(next);
                      setDistrict(getDistrictsForState(next)[0] || 'Other District');
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {Object.keys(STATE_DISTRICT_MAP).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field label="District">
                  <select value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    {districts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Password">
                  <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </Field>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-xl bg-slate-200 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-5 py-2 text-xs font-bold text-white hover:bg-[#b00e17]"
                >
                  <Save className="h-3.5 w-3.5" /> Save Changes
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`text-sm font-bold text-slate-900 mt-1 break-all ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
      {children}
    </div>
  );
}
