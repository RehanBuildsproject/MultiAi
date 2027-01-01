import React, { useEffect, useRef } from 'react';
import { X, Bot, Wallet, ToggleLeft, Users, MessageSquare, Download } from 'lucide-react';

export default function GuideModal({ open, onClose }) {
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    lastFocusedRef.current = document.activeElement;
    panelRef.current?.querySelector('button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      lastFocusedRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to use MultiAi"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div ref={panelRef} className="w-full max-w-lg max-h-[92dvh] rounded-2xl bg-card border border-cardHover shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-cardHover">
          <h2 className="text-lg font-semibold">How to Use MultiAi</h2>
          <button onClick={onClose} className="p-1.5 text-muted hover:text-text min-h-[40px] min-w-[40px] flex items-center justify-center" aria-label="Close guide">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          <Section icon={Bot} title="1. Add AI Agents">
            Open <strong>Settings &amp; Agents</strong>. Add providers (OpenAI, Gemini, DeepSeek,
            Claude, or a custom endpoint). Give each a short nickname and a focused role
            instruction. API keys are encrypted with AES-GCM and stored only in your browser —
            but treat this device as trusted, since decryption happens in-page.
          </Section>
          <Section icon={Wallet} title="2. Set Budgets in ₹">
            Choose per-agent budgets or a shared global pool. MultiAi estimates token cost,
            converts USD → INR using the rate you configure, and deducts in real time.
            A per-agent budget of ₹0 means that agent cannot spend (per-agent mode).
          </Section>
          <Section icon={ToggleLeft} title="3. Toggle Agents">
            Above the chat box you’ll see pill toggles. Only agents marked active will receive
            the next message. An agent without an API key cannot be activated.
          </Section>
          <Section icon={Users} title="4. Single vs Team Mode">
            <strong>Single Mode</strong> sends the whole prompt to one AI (cheapest when the
            message is casual). <strong>Team Mode</strong> lets every active agent respond; you
            can also write sequential pipelines (nicknames are case-insensitive):
            <pre className="mt-2 rounded-lg bg-background border border-cardHover p-3 text-xs overflow-x-auto whitespace-pre">
{`ghop: design a landing page hero
coder: implement the HTML/CSS from ghop
sexy: write tests for the page`}
            </pre>
          </Section>
          <Section icon={MessageSquare} title="5. Casual Intent Detection">
            Short greetings like “hi”, “thanks”, “kaise ho” automatically route to the single
            cheapest active agent so you don’t burn budget on small talk.
          </Section>
          <Section icon={Download} title="6. Unified Output &amp; Export">
            The final answer appears as one clean card. Expand “Agent Logs” to see each
            contribution. Use Copy for the answer text, or Download ZIP to export the response
            and any extracted code blocks. Attachments (＋ button) are stored locally; text
            files contribute a short excerpt to the prompt.
          </Section>
          <Section icon={Bot} title="7. Stop a running request">
            While agents are working, the send button becomes a Stop button — press it to
            cancel in-flight provider calls.
          </Section>
          <p className="text-muted text-xs">
            Provider calls run directly from your browser using the API keys you configure. No demo or simulated responses are included. Browser CORS rules and provider account permissions may affect direct API access — if a provider blocks browser calls, you will see an explicit error (a server proxy would be needed, which this static app does not include).
          </p>
        </div>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/20" aria-hidden="true">
        <Icon size={16} className="text-primary" />
      </div>
      <div>
        <h3 className="font-medium mb-1">{title}</h3>
        <div className="text-muted leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
