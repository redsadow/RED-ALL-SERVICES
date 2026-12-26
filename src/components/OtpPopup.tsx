import React from 'react';
import { X } from 'lucide-react';
import { OtpPopupState } from '../types/portal';

interface OtpPopupProps {
  state: OtpPopupState;
  onClose: () => void;
  onAutoFill: (code: string) => void;
}

/**
 * Compact floating "Enter OTP" notification card with 6 single-row digit boxes
 * and a full-width orange Verify button matching the requested design.
 */
export function OtpPopup({ state, onClose, onAutoFill }: OtpPopupProps) {
  const [digits, setDigits] = React.useState<string[]>(['', '', '', '', '', '']);
  const [mismatch, setMismatch] = React.useState(false);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);

  React.useEffect(() => {
    if (state.open) {
      const normalized = state.code.replace(/\D/g, '').padStart(6, '0').slice(0, 6);
      setDigits(normalized.split(''));
      setMismatch(false);
    }
  }, [state.open, state.code]);

  if (!state.open) return null;

  const handleDigitChange = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      setMismatch(false);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      const chars = clean.slice(0, 6 - index).split('');
      chars.forEach((ch, offset) => {
        next[index + offset] = ch;
      });
      return next;
    });
    setMismatch(false);

    const nextIdx = Math.min(5, index + clean.length);
    inputRefs.current[nextIdx]?.focus();
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entered = digits.join('');
    if (entered.length !== 6 || entered !== state.code) {
      setMismatch(true);
      return;
    }
    setMismatch(false);
    onAutoFill(entered);
  };

  return (
    <div
      role="alertdialog"
      aria-label="Enter OTP"
      data-testid="otp-popup-6digit"
      className="fixed top-5 right-5 z-[1250] w-[328px] max-w-[calc(100vw-2rem)] rounded-3xl bg-white px-6 py-5 shadow-[0_18px_48px_rgba(15,23,42,0.18)] border border-slate-100 animate-[slideIn_.25s_ease-out]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss OTP notification"
        className="absolute top-3.5 right-3.5 rounded-full p-1 text-slate-300 hover:bg-slate-100 hover:text-slate-600 transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <form onSubmit={handleSubmit}>
        <h3 className="text-[19px] font-extrabold tracking-tight text-[#1e293b] text-center mb-4">
          Enter OTP
        </h3>

        <div className="grid grid-cols-6 gap-2 mb-4">
          {digits.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => {
                inputRefs.current[idx] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={6}
              aria-label={`OTP digit ${idx + 1}`}
              value={digit}
              onChange={(e) => handleDigitChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              onFocus={(e) => e.currentTarget.select()}
              className={`h-11 w-full rounded-xl text-center text-[17px] font-extrabold text-[#1e293b] tabular-nums transition-all focus:bg-white focus:outline-none focus:ring-2 ${
                mismatch
                  ? 'bg-red-50 border border-red-300 focus:border-red-500 focus:ring-red-200'
                  : 'bg-[#f1f5f9] border border-slate-200/70 focus:border-[#eb5a28] focus:ring-[#eb5a28]/20'
              }`}
            />
          ))}
        </div>

        {mismatch && (
          <p className="text-[11px] font-semibold text-red-600 text-center -mt-2 mb-3">
            Invalid OTP. Please enter code {state.code}.
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-xl bg-[#eb5a28] hover:bg-[#d64c1c] active:scale-[0.99] py-2.5 text-[15px] font-extrabold text-white shadow-sm transition-all"
        >
          Verify
        </button>
      </form>
    </div>
  );
}
