/**
 * Budget tracking in INR (₹).
 * Converts USD cost → INR using a configurable rate.
 *
 * NOTE: This is client-side bookkeeping only. Clearing site data resets it.
 * It is a spend *guide*, not a billing enforcement mechanism.
 */

export const DEFAULT_USD_TO_INR = 84; // approximate, user-configurable

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function sanitizeAmount(value) {
  const n = finiteOr(value, 0);
  return Math.max(0, Math.round(n * 100) / 100);
}

export function usdToInr(usd, rate = DEFAULT_USD_TO_INR) {
  const safeUsd = Math.max(0, finiteOr(usd, 0));
  const safeRate = finiteOr(rate, DEFAULT_USD_TO_INR);
  if (safeRate <= 0) return 0;
  return sanitizeAmount(safeUsd * safeRate);
}

export function calcRemaining(budget, spent) {
  const b = sanitizeAmount(budget);
  const s = sanitizeAmount(spent);
  const remaining = Math.round((b - s) * 100) / 100;
  return remaining > 0 ? remaining : 0;
}

export function isExhausted(budget, spent) {
  const b = finiteOr(budget, 0);
  const s = Math.max(0, finiteOr(spent, 0));
  if (!(b > 0)) return true;
  return Math.round(s * 100) >= Math.round(b * 100);
}

export function remainingPercent(budget, spent) {
  const b = finiteOr(budget, 0);
  if (!(b > 0)) return 0;
  const pct = (calcRemaining(b, spent) / b) * 100;
  return Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0;
}

/**
 * Find the cheapest active agent that still has remaining budget.
 * Ranking uses the agent model's estimated cost (via `costOf`, typically
 * estimateCostUSD(model, 1000, 1000)) — NOT budget size. Stable tie-break
 * by nickname then id so equal-cost ordering is deterministic.
 */
export function findCheapestAvailable(agents, spentMap = {}, globalBudget = 0, globalSpent = 0, useGlobal = false, costOf) {
  if (!Array.isArray(agents)) return null;
  const candidates = agents.filter((a) => {
    if (!a || !a.active) return false;
    if (useGlobal) return !isExhausted(globalBudget, globalSpent);
    return !isExhausted(a.budget || 0, (spentMap[a.id] || 0));
  });
  if (candidates.length === 0) return null;

  const cost = (a) => {
    if (typeof costOf === 'function') {
      const c = finiteOr(costOf(a), NaN);
      if (Number.isFinite(c)) return c;
    }
    return Number.POSITIVE_INFINITY;
  };

  return [...candidates].sort((a, b) => {
    const diff = cost(a) - cost(b);
    if (diff !== 0 && Number.isFinite(diff)) return diff;
    const nick = String(a.nickname || '').localeCompare(String(b.nickname || ''));
    if (nick !== 0) return nick;
    return String(a.id || '').localeCompare(String(b.id || ''));
  })[0];
}
