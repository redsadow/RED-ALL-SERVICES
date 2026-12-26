import React from 'react';
import { ArrowLeft, X, Check } from 'lucide-react';

interface TermsModalProps {
  open: boolean;
  onClose: () => void;
  onAccept: () => void;
}

export function TermsModal({ open, onClose, onAccept }: TermsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-label="Terms and Conditions"
    >
      <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#d3121d] to-[#991b1b] px-4 sm:px-6 py-4 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from terms"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                RED ALL SERVICE — Terms &amp; Conditions
              </h3>
              <p className="text-xs text-rose-100 mt-0.5 truncate">
                नियम एवं शर्तें · Effective Date: 22 December 2026
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terms modal"
            className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto text-sm leading-relaxed text-slate-700 space-y-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-900">
            <strong>Website:</strong> RED ALL SERVICE &nbsp;·&nbsp;{' '}
            <strong>Powered by:</strong> RED SADOW &nbsp;·&nbsp;{' '}
            <strong>Effective Date:</strong> 22 December 2026
          </div>

          <p>
            RED ALL SERVICE में आपका स्वागत है। यह एक डिजिटल सर्विस पोर्टल है, जिसका उद्देश्य
            नागरिकों को विभिन्न ऑनलाइन डिजिटल सेवाएँ, सरकारी कार्यों के आधिकारिक लिंक, दस्तावेज
            सेवाएँ तथा AI सहायता प्राप्त PDF, Image एवं Typing टूल्स उपलब्ध कराना है।
          </p>

          <div>
            <h4 className="font-bold text-slate-900 mb-1">1. Website Purpose</h4>
            <p>
              Aadhaar, PAN, Voter ID, Bihar RTPS और Bihar Land जैसी सरकारी सेवाएँ सीधे संबंधित
              सरकारी विभाग की आधिकारिक वेबसाइट पर खुलती हैं। PDF, Image और Document टूल्स इसी
              पोर्टल में काम करते हैं।
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-1">2. User Registration &amp; Account</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li>रजिस्ट्रेशन के समय सही जानकारी देना अनिवार्य है।</li>
              <li>यूजर अपने Login ID और Password की सुरक्षा के लिए जिम्मेदार होगा।</li>
              <li>किसी अन्य व्यक्ति का अकाउंट बिना अनुमति इस्तेमाल नहीं किया जा सकता।</li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-1">3. Government Services Disclaimer</h4>
            <p>
              RED ALL SERVICE एक स्वतंत्र डिजिटल सर्विस पोर्टल है। यह किसी सरकारी विभाग या मंत्रालय
              की आधिकारिक वेबसाइट नहीं है। सरकारी आवेदन की स्वीकृति और प्रमाणपत्र जारी करना संबंधित
              सरकारी विभाग के अधिकार क्षेत्र में आता है।
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 mb-1">4. Personal Information &amp; Documents</h4>
            <ul className="list-disc pl-5 space-y-1">
              <li>अपलोड किए गए दस्तावेज सही और वैध होने चाहिए।</li>
              <li>गैरकानूनी कार्यों या फर्जी प्रमाणपत्र बनाने के लिए पोर्टल का उपयोग प्रतिबंधित है।</li>
            </ul>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-slate-900">
            <div className="text-xs font-bold text-[#d3121d] mb-1">User Consent</div>
            <p className="font-medium">
              "I have read and agree to the Terms &amp; Conditions and Privacy Policy of RED ALL
              SERVICE."
            </p>
            <p className="text-xs text-slate-600 mt-1">
              "मैंने RED ALL SERVICE की नियम एवं शर्तें तथा गोपनीयता नीति पढ़ ली है और उनसे सहमत हूँ।"
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-t border-slate-200">
          <span className="text-xs text-slate-500">© 2027 RED ALL SERVICE • Powered by RED SADOW</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-200 px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-300 transition-colors"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onAccept}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d3121d] px-4 py-2 text-xs font-bold text-white hover:bg-[#b00e17] transition-colors"
            >
              <Check className="h-4 w-4" /> I Agree &amp; Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
