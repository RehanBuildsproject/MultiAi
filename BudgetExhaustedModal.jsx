import React, { useState, useEffect, useRef } from 'react';
import { AlertCircle, RefreshCw, SkipForward, ArrowRightLeft, Plus, X } from 'lucide-react';

/**
 * BudgetExhaustedModal — dialog semantics, Escape/backdrop close (resolves
 * as 'skip'), focus moves in on open, Retry-After countdown for rate limits.
 */
export default function BudgetExhaustedModal({
  agent,
  reason,
  retryAfterMs,
  onReassign,
  onIncrease,
  onWait,
  onSkip,
  onClose,
}) {
  const [extra, setExtra] = useState(2);
  const initialSecs = reason === 'rate' ? Math.ceil((retryAfterMs || 30000) / 1000) : 0;
  const [timer, setTimer] = useState(initialSecs);
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);

  useEffect(() => {
    setTimer(reason === 'rate' ? Math.ceil((retryAfterMs || 30000) / 1000) : 0);
  }, [reason, retryAfterMs, agent?.id]);

  useEffect(() => {
    if (reason !== 'rate' || timer <= 0) return;
    const id = setInterval(() => setTimer((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [reason, timer]);

  useEffect(() => {
    lastFocusedRef.current = document.activeElement;
    panelRef.current?.querySelector('button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      lastFocusedRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!agent) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={reason === 'rate' ? 'Rate limit hit' : 'Budget exhausted'}
      onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div ref={panelRef} className="w-full max-w-md rounded-2xl bg-card border border-cardHover shadow-2xl overflow-hidden">
        <div className="px-6 py-5">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 shrink-0" aria-hidden="true">
              <AlertCircle size={22} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-semibold">
                {reason === 'rate' ? 'Rate limit hit' : 'Budget exhausted'}
              </h3>
              <p className="mt-1 text-sm text-muted leading-relaxed">
                {reason === 'budget' ? (
                  <>
                    <strong className="text-text">{agent.nickname}</strong> has run out of budget
                    {agent.budget != null ? <> (₹{Number(agent.budget || 0).toFixed(2)})</> : null}.
                    What would you like to do?
                  </>
                ) : (
                  <>
                    <strong className="text-text">{agent.nickname}</strong> hit an API rate limit. You can wait or reassign the task.
                  </>
                )}
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-muted hover:text-text p-1.5 shrink-0 min-h-[36px] min-w-[36px]">
              <X size={18} />
            </button>
          </div>

          <div className="mt-6 space-y-2">
            <button
              onClick={onReassign}
              className="w-full flex items-center gap-3 rounded-xl bg-cardHover px-4 py-3 text-left text-sm hover:bg-cardHover/80 transition min-h-[52px]"
            >
              <ArrowRightLeft size={18} className="text-primary shrink-0" />
              <div>
                <div className="font-medium">Reassign task to another active AI</div>
                <div className="text-xs text-muted">Picks the cheapest available agent</div>
              </div>
            </button>

            {reason === 'budget' && (
              <div className="rounded-xl bg-cardHover px-4 py-3">
                <div className="flex items-center gap-3">
                  <Plus size={18} className="text-primary shrink-0" />
                  <div className="flex-1">
                    <div className="font-medium text-sm">Increase budget for {agent.nickname}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-sm text-muted">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={extra}
                        onChange={(e) => setExtra(Number(e.target.value) || 0)}
                        className="w-20 rounded-lg bg-background border border-cardHover px-2 py-1 text-sm outline-none focus:border-primary"
                        aria-label="Extra budget in rupees"
                      />
                      <button
                        onClick={() => onIncrease(Math.max(0, Number(extra) || 0))}
                        disabled={!(Number(extra) > 0)}
                        className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-40 min-h-[36px]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {reason === 'rate' && (
              <button
                onClick={() => { if (timer <= 0) onWait(); }}
                disabled={timer > 0}
                className="w-full flex items-center gap-3 rounded-xl bg-cardHover px-4 py-3 text-left text-sm hover:bg-cardHover/80 transition disabled:opacity-50 min-h-[52px]"
              >
                <RefreshCw size={18} className="text-primary shrink-0" />
                <div>
                  <div className="font-medium">
                    Wait for rate limit reset {timer > 0 ? `(${timer}s)` : ''}
                  </div>
                  <div className="text-xs text-muted">Then retry the same agent</div>
                </div>
              </button>
            )}

            <button
              onClick={onSkip}
              className="w-full flex items-center gap-3 rounded-xl bg-cardHover px-4 py-3 text-left text-sm hover:bg-cardHover/80 transition min-h-[52px]"
            >
              <SkipForward size={18} className="text-muted shrink-0" />
              <div>
                <div className="font-medium">Skip this AI</div>
                <div className="text-xs text-muted">Continue the pipeline without it</div>
              </div>
            </button>
          </div>
        </div>

        <div className="border-t border-cardHover px-6 py-3 flex justify-end">
          <button onClick={onClose} className="text-sm text-muted hover:text-text min-h-[40px] px-2">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
