import React, { useEffect } from 'react';
import { Info, X } from 'lucide-react';

/**
 * Toast: auto-dismisses, has a manual close button, resets its timer when
 * the message changes, and supports a queue (array of {id, text}).
 * Accepts either `message` (string, backwards-compatible) or `toasts` (array).
 */
export default function Toast({ message, toasts, onClose, duration = 4000 }) {
  const list = Array.isArray(toasts) && toasts.length
    ? toasts
    : (message ? [{ id: 'single', text: message }] : []);

  useEffect(() => {
    if (!list.length) return;
    const t = setTimeout(() => onClose?.(list[0]?.id), duration);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list[0]?.id, list[0]?.text, duration]);

  if (!list.length) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] space-y-2 w-[min(92vw,480px)]" role="status" aria-live="polite">
      {list.slice(0, 3).map((t) => (
        <div key={t.id} className="flex items-center gap-2 rounded-xl bg-card border border-cardHover px-4 py-3 shadow-2xl text-sm">
          <Info size={16} className="text-primary shrink-0" />
          <span className="flex-1">{t.text}</span>
          <button onClick={() => onClose?.(t.id)} aria-label="Dismiss notification" className="text-muted hover:text-text shrink-0">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
