import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Wallet, ChevronDown } from 'lucide-react';
import { calcRemaining, remainingPercent, sanitizeAmount } from './budget.js';

const inr = (n) => `₹${sanitizeAmount(n).toFixed(2)}`;

export default function BudgetBar({ agents, spent, globalSpent, settings }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const { totalBudget, totalUsed, left, pctLeft } = useMemo(() => {
    const tb = settings.useGlobalBudget
      ? sanitizeAmount(settings.globalBudget)
      : (agents || []).reduce((s, a) => s + sanitizeAmount(a.budget), 0);
    const tu = settings.useGlobalBudget
      ? sanitizeAmount(globalSpent)
      : (agents || []).reduce((s, a) => s + sanitizeAmount(spent?.[a.id]), 0);
    return {
      totalBudget: tb,
      totalUsed: tu,
      left: calcRemaining(tb, tu),
      pctLeft: remainingPercent(tb, tu),
    };
  }, [agents, spent, globalSpent, settings.useGlobalBudget, settings.globalBudget]);

  const barColor = pctLeft <= 0 ? 'bg-red-500' : pctLeft < 25 ? 'bg-amber-500' : 'bg-primary';

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Budget: ${inr(left)} left of ${inr(totalBudget)}`}
        className="flex items-center gap-2 rounded-lg bg-cardHover px-3 py-1.5 text-xs hover:bg-cardHover/80 transition min-h-[36px] max-w-[70vw]"
      >
        <Wallet size={14} className="text-primary shrink-0" />
        <span className="truncate">
          Total: {inr(totalBudget)} | Used: {inr(totalUsed)} | Left:{' '}
          <span className={left < 1 ? 'text-red-400 font-semibold' : ''}>{inr(left)}</span>
        </span>
        <ChevronDown size={12} className="text-muted shrink-0" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[min(80vw,288px)] rounded-xl bg-card border border-cardHover shadow-xl z-40 p-3" role="region" aria-label="Spend breakdown">
          <p className="text-xs text-muted mb-2 uppercase tracking-wider">Spend Breakdown</p>
          <div className="h-1.5 rounded-full bg-background overflow-hidden mb-3" role="progressbar" aria-valuenow={Math.round(pctLeft)} aria-valuemin={0} aria-valuemax={100} aria-label="Budget remaining">
            <div className={`h-full ${barColor} transition-all`} style={{ width: `${pctLeft}%` }} />
          </div>
          {(agents || []).map((a) => {
            const s = sanitizeAmount(spent?.[a.id]);
            const b = settings.useGlobalBudget ? sanitizeAmount(settings.globalBudget) : sanitizeAmount(a.budget);
            return (
              <div key={a.id} className="flex items-center justify-between py-1.5 text-sm gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: a.color || '#2563EB' }} aria-hidden="true" />
                  <span className="truncate">{a.nickname}</span>
                </div>
                <span className="text-muted shrink-0">{inr(s)} / {inr(b)}</span>
              </div>
            );
          })}
          {settings.useGlobalBudget && (
            <div className="mt-2 pt-2 border-t border-cardHover text-xs text-muted">
              Shared global pool: {inr(settings.globalBudget)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
