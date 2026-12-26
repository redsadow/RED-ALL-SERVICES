import React from 'react';
import { UserProfile } from '../types/portal';

interface UserAvatarProps {
  avatarType: UserProfile['avatarType'];
  avatarValue: string;
  avatarBg?: string;
  alt: string;
  sizeClass?: string;
  textClass?: string;
}

export function UserAvatar({
  avatarType,
  avatarValue,
  avatarBg = 'bg-slate-100',
  alt,
  sizeClass = 'h-10 w-10',
  textClass = 'text-xl',
}: UserAvatarProps) {
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [avatarValue]);

  if (avatarType === 'image' && avatarValue && !imgError) {
    return (
      <img
        src={avatarValue}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 shrink-0 bg-slate-100`}
      />
    );
  }

  return (
    <div
      aria-label={alt}
      className={`${sizeClass} ${avatarBg} rounded-full flex items-center justify-center border border-slate-200 shrink-0 select-none ${textClass}`}
    >
      <span role="img" aria-hidden="true">
        {avatarValue || '😎'}
      </span>
    </div>
  );
}
