import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronRight, ChevronLeft, Bot, Wallet, ToggleLeft, Users } from 'lucide-react';

const STEPS = [
  {
    title: 'Add your AI agents + API keys',
    body: 'Open Settings (gear icon) and add providers like OpenAI, Gemini, DeepSeek or Claude. Give each a nickname (e.g. “ghop”) and a role instruction. Keys are encrypted and stay only on your device.',
    icon: Bot,
  },
  {
    title: 'Set budgets in ₹',
    body: 'Assign a per-AI budget (₹2, ₹4, ₹7…) or use a shared global pool (e.g. ₹17). MultiAi tracks real token spend converted to Indian Rupees and stops an agent when it hits its limit.',
    icon: Wallet,
  },
  {
    title: 'Toggle AIs ON/OFF',
    body: 'Above the chat input you’ll see pill toggles for every agent. Turn them on or off per message. Only active agents will respond.',
    icon: ToggleLeft,
  },
  {
    title: 'Single Mode vs Team Mode',
    body: 'Single Mode routes the whole prompt to one AI. Team Mode lets multiple AIs collaborate. You can also write sequential pipelines with “nickname: instruction” lines.',
    icon: Users,
  },
];

export default function Onboarding({ onFinish }) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const Icon = current.icon;
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);

  useEffect(() => {
    lastFocusedRef.current = document.activeElement;
    panelRef.current?.querySelector('button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onFinish();
      if (e.key === 'ArrowRight') setStep((s) => Math.min(STEPS.length - 1, s + 1));
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      lastFocusedRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Welcome tour">
      <div ref={panelRef} className="w-full max-w-md rounded-2xl bg-card border border-cardHover shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-cardHover">
          <span className="text-sm text-muted">Step {step + 1} of {STEPS.length}</span>
          <button
            onClick={onFinish}
            className="p-1.5 rounded hover:bg-cardHover text-muted hover:text-text min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Skip tour"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-primary/20" aria-hidden="true">
            <Icon size={28} className="text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-3">{current.title}</h2>
          <p className="text-muted text-sm leading-relaxed">{current.body}</p>
        </div>

        <div className="flex items-center justify-between px-5 py-4 border-t border-cardHover">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="flex items-center gap-1 text-sm text-muted disabled:opacity-30 hover:text-text min-h-[44px] px-2"
          >
            <ChevronLeft size={16} /> Back
          </button>

          <div className="flex gap-1.5" aria-hidden="true">
            {STEPS.map((_, i) => (
              <div key={i} className={`h-1.5 w-6 rounded-full transition-colors ${i === step ? 'bg-primary' : 'bg-cardHover'}`} />
            ))}
          </div>

          {step < STEPS.length - 1 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              className="flex items-center gap-1 text-sm text-primary font-medium min-h-[44px] px-2"
            >
              Next <ChevronRight size={16} />
            </button>
          ) : (
            <button
              onClick={onFinish}
              className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-white hover:bg-primary/90 min-h-[44px]"
            >
              Get Started
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
