import React from 'react';
import { Camera, Smile } from 'lucide-react';
import { AVATAR_EMOJIS } from '../data/constants';
import { AvatarType } from '../types/portal';
import { UserAvatar } from './UserAvatar';

interface AvatarPickerProps {
  avatarType: AvatarType;
  avatarValue: string;
  avatarBg?: string;
  onChange: (type: AvatarType, value: string, bg?: string) => void;
  compact?: boolean;
}

export function AvatarPicker({
  avatarType,
  avatarValue,
  avatarBg = 'bg-sky-100',
  onChange,
  compact = false,
}: AvatarPickerProps) {
  const [mode, setMode] = React.useState<'upload' | 'emoji'>(
    avatarValue && avatarType === 'emoji' ? 'emoji' : 'upload'
  );
  const fileRef = React.useRef<HTMLInputElement>(null);

  const [uploadError, setUploadError] = React.useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 256;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onChange('image', String(reader.result), undefined);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onChange('image', canvas.toDataURL('image/jpeg', 0.84), undefined);
      };
      img.onerror = () => setUploadError('Could not load this image file.');
      img.src = reader.result;
    };
    reader.onerror = () => setUploadError('Could not read the selected file.');
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3">
        {avatarValue ? (
          <UserAvatar
            avatarType={avatarType}
            avatarValue={avatarValue}
            avatarBg={avatarBg}
            alt="Selected profile avatar"
            sizeClass={compact ? 'h-12 w-12' : 'h-14 w-14'}
            textClass={compact ? 'text-2xl' : 'text-3xl'}
          />
        ) : (
          <div
            className={`flex ${compact ? 'h-12 w-12' : 'h-14 w-14'} items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-100 text-slate-400 shrink-0`}
            aria-label="No avatar selected"
          >
            <Camera className="h-5 w-5" />
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'upload'
                ? 'bg-[#071A3D] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => setMode('emoji')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === 'emoji'
                ? 'bg-[#d3121d] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Smile className="h-3.5 w-3.5" />
            25 Emojis
          </button>
        </div>
      </div>

      {mode === 'upload' ? (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-rose-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#d3121d] hover:file:bg-rose-100 cursor-pointer border border-slate-200 rounded-lg bg-slate-50 p-1"
            />
          </div>
          {uploadError && (
            <p className="text-[11px] font-semibold text-red-600">{uploadError}</p>
          )}
        </div>
      ) : (
        <div
          className="grid grid-cols-5 sm:grid-cols-9 gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200"
          data-testid="emoji-grid-25"
        >
          {AVATAR_EMOJIS.map((item) => {
            const active = avatarType === 'emoji' && avatarValue === item.emoji;
            return (
              <button
                key={item.emoji}
                type="button"
                title={item.label}
                aria-label={`Select emoji ${item.label}`}
                onClick={() => onChange('emoji', item.emoji, item.bg)}
                className={`flex h-9 w-full items-center justify-center rounded-lg text-lg transition-transform ${
                  item.bg
                } ${
                  active
                    ? 'ring-2 ring-[#d3121d] scale-105 shadow-sm'
                    : 'hover:scale-105 opacity-90 hover:opacity-100'
                }`}
              >
                {item.emoji}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
