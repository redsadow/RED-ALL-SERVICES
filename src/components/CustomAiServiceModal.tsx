import React from 'react';
import { Sparkles, X, Loader2, Copy, Check, AlertCircle, RotateCcw } from 'lucide-react';
import { AdminServiceCard } from '../types/portal';
import { askAiText } from '../utils/aiClient';

interface CustomAiServiceModalProps {
  service: AdminServiceCard;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function CustomAiServiceModal({
  service,
  onClose,
  onNotify,
}: CustomAiServiceModalProps) {
  const [userInput, setUserInput] = React.useState('');
  const [response, setResponse] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [copied, setCopied] = React.useState(false);

  const runPrompt = React.useCallback(async () => {
    setBusy(true);
    setError('');
    setCopied(false);
    try {
      const adminPrompt =
        service.aiPrompt?.trim() ||
        `Help the user with "${service.name}": ${service.description}`;
      const combined = userInput.trim()
        ? `${adminPrompt}\n\nUser Details / Input:\n${userInput.trim()}`
        : adminPrompt;
      const result = await askAiText(combined);
      setResponse(result || 'No response generated.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not run AI service right now. Please check Gemini API key configuration.'
      );
    } finally {
      setBusy(false);
    }
  }, [service, userInput]);

  const handleCopy = () => {
    if (!response) return;
    navigator.clipboard?.writeText(response).catch(() => {});
    setCopied(true);
    onNotify('AI response copied!');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[1060] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-label={service.name}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#071A3D] via-[#0B2D6E] to-[#d3121d] px-5 py-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            {service.customIconImage ? (
              <img
                src={service.customIconImage}
                alt={service.name}
                className="h-11 w-11 rounded-xl bg-white object-cover shrink-0 border border-white/40"
              />
            ) : (
              <div className="h-11 w-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles className="h-6 w-6 text-amber-300" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-extrabold truncate">
                  {service.name}
                </h3>
                {service.highlightName && (
                  <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-950 shrink-0">
                    {service.highlightName}
                  </span>
                )}
              </div>
              <p className="text-xs text-blue-100 truncate">
                {service.description || 'Auto AI Powered Service'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI service"
            className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {service.aiPrompt && (
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 text-xs text-[#071A3D]">
              <span className="font-bold">AI Instruction: </span>
              <span className="text-slate-700">{service.aiPrompt}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="custom-ai-input"
              className="block text-xs font-bold text-slate-700 mb-1.5"
            >
              Enter Your Details / Question (Optional)
            </label>
            <textarea
              id="custom-ai-input"
              rows={4}
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Write your details, name, text, or question for this AI service..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:border-[#d3121d] focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={runPrompt}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-[#d3121d] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#b00e17] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{busy ? 'Generating...' : response ? 'Run Again' : 'Run Auto AI Service'}</span>
            </button>
            {response && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-200"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied' : 'Copy Output'}</span>
              </button>
            )}
            {userInput && (
              <button
                type="button"
                onClick={() => {
                  setUserInput('');
                  setResponse('');
                  setError('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>

          {response && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                <Sparkles className="h-3.5 w-3.5" /> AI Output
              </div>
              <div className="text-sm text-slate-900 whitespace-pre-wrap leading-relaxed">
                {response}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
