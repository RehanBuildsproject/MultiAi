import { useState, useEffect, useCallback, useRef } from 'react';
import { encryptText, decryptText } from './crypto.js';
import { validateCustomEndpoint } from './providers.js';
import { sanitizeAmount } from './budget.js';

const AGENTS_KEY = 'multiai_agents_v2';
const LEGACY_AGENTS_KEY = 'multiai_agents';
const SETTINGS_KEY = 'multiai_settings_v2';
const LEGACY_SETTINGS_KEY = 'multiai_settings';
const SPENT_KEY = 'multiai_spent_v2';
const LEGACY_SPENT_KEY = 'multiai_spent';
const AGENT_SCHEMA_VERSION = 2;

const DEFAULT_SETTINGS = {
  usdToInr: 84,
  globalBudget: 17,
  useGlobalBudget: true,
  mode: 'team',
  onboardingDone: false,
  proxyUrl: '',
};

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
export const NICKNAME_RE = /^[\p{L}\p{N}_\- ]{1,32}$/u;

export function makeId(prefix) {
  const rand = (typeof crypto !== 'undefined' && crypto.getRandomValues)
    ? Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('')
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

/** Validate + normalize an agent. Returns { ok, error?, agent? } */
export function validateAgent(input, existingAgents = [], selfId = null) {
  const a = input || {};
  const nickname = String(a.nickname || '').trim();
  if (!nickname) return { ok: false, error: 'Nickname is required.' };
  if (!NICKNAME_RE.test(nickname)) return { ok: false, error: 'Nickname must be 1–32 letters, numbers, spaces, _ or -.' };
  const clash = existingAgents.find(
    (x) => x.id !== selfId && String(x.nickname || '').trim().toLowerCase() === nickname.toLowerCase()
  );
  if (clash) return { ok: false, error: `Nickname "${nickname}" is already used by another agent.` };

  const provider = String(a.provider || 'openai').toLowerCase();
  const allowed = ['openai', 'gemini', 'deepseek', 'anthropic', 'custom'];
  if (!allowed.includes(provider)) return { ok: false, error: `Unknown provider: ${provider}` };

  const model = String(a.model || '').trim();
  if (!model) return { ok: false, error: 'Model ID is required (use the exact ID from your provider account).' };
  if (model.length > 120) return { ok: false, error: 'Model ID is too long.' };

  if (provider === 'custom') {
    const check = validateCustomEndpoint(a.customEndpoint);
    if (!check.ok) return { ok: false, error: check.error };
  }

  const role = String(a.role || '');
  if (role.length > 4000) return { ok: false, error: 'Role/system instruction is too long (max 4000 characters).' };

  const budgetRaw = Number(a.budget);
  if (!Number.isFinite(budgetRaw) || budgetRaw < 0) return { ok: false, error: 'Budget must be a number ≥ 0.' };

  const color = HEX_COLOR_RE.test(String(a.color || '')) ? a.color : '#2563EB';

  return {
    ok: true,
    agent: {
      ...a,
      nickname,
      provider,
      model,
      role,
      budget: sanitizeAmount(budgetRaw),
      color,
      customEndpoint: provider === 'custom' ? String(a.customEndpoint || '').trim() : (a.customEndpoint || ''),
      active: a.apiKey?.trim() ? a.active !== false : false,
      schemaVersion: AGENT_SCHEMA_VERSION,
    },
  };
}

function safeParse(raw, fallback) {
  if (raw === null) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

export function useAgents() {
  const [agents, setAgentsState] = useState([]);
  const [settings, setSettingsState] = useState(DEFAULT_SETTINGS);
  const [spent, setSpentState] = useState({});
  const [globalSpent, setGlobalSpentState] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');

  const agentsRef = useRef(agents);
  agentsRef.current = agents;
  const spentRef = useRef(spent);
  spentRef.current = spent;
  const globalSpentRef = useRef(globalSpent);
  globalSpentRef.current = globalSpent;
  const persistQueueRef = useRef(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const errors = [];
      try {
        // --- Agents (migrate legacy key if needed) ---
        let raw = null;
        try { raw = localStorage.getItem(AGENTS_KEY); } catch { /* private mode */ }
        if (!raw) {
          try { raw = localStorage.getItem(LEGACY_AGENTS_KEY); } catch { /* ignore */ }
        }
        const parsed = safeParse(raw, []);
        const list = Array.isArray(parsed) ? parsed : [];
        const decrypted = [];
        for (const a of list) {
          if (!a || String(a.id || '').startsWith('demo-')) continue;
          let apiKey = '';
          if (a.apiKeyEnc) {
            try {
              apiKey = await decryptText(a.apiKeyEnc);
            } catch (e) {
              // Do NOT silently drop the agent — keep it, mark key as needs re-entry.
              errors.push(`"${a.nickname || a.id}": saved key could not be decrypted — re-enter it in Settings.`);
              apiKey = '';
            }
          }
          decrypted.push({
            ...a,
            id: a.id || makeId('agent'),
            nickname: String(a.nickname || 'Agent'),
            provider: a.provider || 'openai',
            model: a.model || '',
            role: String(a.role || ''),
            budget: sanitizeAmount(a.budget ?? 0),
            color: HEX_COLOR_RE.test(String(a.color || '')) ? a.color : '#2563EB',
            active: apiKey ? a.active !== false : false,
            schemaVersion: a.schemaVersion || 1,
            apiKey,
          });
        }
        if (!cancelled) setAgentsState(decrypted);

        // --- Settings ---
        let sRaw = null;
        try { sRaw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY); } catch { /* ignore */ }
        const savedSettings = safeParse(sRaw, {});
        if (savedSettings && typeof savedSettings === 'object') {
          const clean = { ...savedSettings };
          delete clean.demoMode;
          if (!cancelled) {
            setSettingsState({
              ...DEFAULT_SETTINGS,
              ...clean,
              usdToInr: Number(clean.usdToInr) > 0 ? Number(clean.usdToInr) : DEFAULT_SETTINGS.usdToInr,
              globalBudget: sanitizeAmount(clean.globalBudget ?? DEFAULT_SETTINGS.globalBudget),
              mode: clean.mode === 'single' ? 'single' : 'team',
              proxyUrl: typeof clean.proxyUrl === 'string' ? clean.proxyUrl : '',
            });
          }
        }

        // --- Spent ---
        let spentRaw = null;
        try { spentRaw = localStorage.getItem(SPENT_KEY) || localStorage.getItem(LEGACY_SPENT_KEY); } catch { /* ignore */ }
        const sp = safeParse(spentRaw, {});
        if (sp && typeof sp === 'object') {
          const cleanSpent = {};
          for (const [k, v] of Object.entries(sp.agents || {})) cleanSpent[k] = sanitizeAmount(v);
          if (!cancelled) {
            setSpentState(cleanSpent);
            setGlobalSpentState(sanitizeAmount(sp.global || 0));
          }
        }
      } catch (e) {
        console.error('Failed to load saved agents/settings', e);
        if (!cancelled) errors.push('Saved data could not be read fully. Your agents list may be incomplete — check Settings.');
      } finally {
        if (!cancelled) {
          if (errors.length) setLoadError(errors.join(' '));
          setLoaded(true);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const persistAgents = useCallback((next) => {
    setAgentsState(next);
    agentsRef.current = next;
    // Serialize persists so rapid edits cannot race/interleave writes.
    persistQueueRef.current = persistQueueRef.current.then(async () => {
      try {
        const toStore = [];
        for (const a of next) {
          const { apiKey, ...rest } = a;
          toStore.push({ ...rest, schemaVersion: AGENT_SCHEMA_VERSION, apiKeyEnc: apiKey ? await encryptText(apiKey) : '' });
        }
        localStorage.setItem(AGENTS_KEY, JSON.stringify(toStore));
      } catch (e) {
        console.error('Failed to persist agents', e);
        setLoadError('Could not save agents: ' + (e?.message || String(e)));
        throw e;
      }
    });
    return persistQueueRef.current;
  }, []);

  const persistSettings = useCallback((next) => {
    const clean = { ...next };
    delete clean.demoMode;
    if (!(Number(clean.usdToInr) > 0)) clean.usdToInr = DEFAULT_SETTINGS.usdToInr;
    clean.globalBudget = sanitizeAmount(clean.globalBudget);
    clean.mode = clean.mode === 'single' ? 'single' : 'team';
    clean.proxyUrl = typeof clean.proxyUrl === 'string' ? clean.proxyUrl.trim() : '';
    setSettingsState(clean);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(clean));
    } catch (e) {
      console.error('Failed to persist settings', e);
      setLoadError('Could not save settings (storage full/blocked?): ' + (e?.message || String(e)));
    }
  }, []);

  const persistSpent = useCallback((agentSpent, gSpent) => {
    setSpentState(agentSpent);
    setGlobalSpentState(gSpent);
    spentRef.current = agentSpent;
    globalSpentRef.current = gSpent;
    try {
      localStorage.setItem(SPENT_KEY, JSON.stringify({ agents: agentSpent, global: sanitizeAmount(gSpent) }));
    } catch (e) {
      console.error('Failed to persist spent', e);
    }
  }, []);

  const addAgent = useCallback((agent) => {
    const check = validateAgent(agent, agentsRef.current);
    if (!check.ok) throw new Error(check.error);
    const id = makeId('agent');
    const next = [...agentsRef.current, { ...check.agent, id }];
    persistAgents(next);
    return id;
  }, [persistAgents]);

  const updateAgent = useCallback((id, patch) => {
    const current = agentsRef.current.find((a) => a.id === id);
    if (!current) return;
    const merged = { ...current, ...patch };
    const check = validateAgent(merged, agentsRef.current, id);
    if (!check.ok) throw new Error(check.error);
    const next = agentsRef.current.map((a) => (a.id === id ? { ...check.agent, id } : a));
    persistAgents(next);
  }, [persistAgents]);

  const removeAgent = useCallback((id) => {
    const next = agentsRef.current.filter((a) => a.id !== id);
    persistAgents(next);
    // Drop orphaned spend entry for the deleted agent
    const restSpent = { ...(spentRef.current || {}) };
    delete restSpent[id];
    persistSpent(restSpent, globalSpentRef.current);
  }, [persistAgents, persistSpent]);

  const toggleAgent = useCallback((id) => {
    const next = agentsRef.current.map((a) => {
      if (a.id !== id) return a;
      // Never enable an agent that has no key
      const nextActive = a.apiKey?.trim() ? !a.active : false;
      return { ...a, active: nextActive };
    });
    persistAgents(next);
  }, [persistAgents]);

  /** Atomic-ish spend increment based on refs (safe under concurrent calls). */
  const addSpend = useCallback((agentId, amountInr) => {
    const amt = sanitizeAmount(amountInr);
    const newAgentSpent = { ...spentRef.current, [agentId]: sanitizeAmount((spentRef.current[agentId] || 0) + amt) };
    const newGlobal = sanitizeAmount(globalSpentRef.current + amt);
    persistSpent(newAgentSpent, newGlobal);
    return { agentSpent: newAgentSpent[agentId], globalSpent: newGlobal };
  }, [persistSpent]);

  const resetBudgets = useCallback(() => {
    persistSpent({}, 0);
  }, [persistSpent]);

  return {
    agents,
    settings,
    spent,
    globalSpent,
    loaded,
    loadError,
    setLoadError,
    addAgent,
    updateAgent,
    removeAgent,
    toggleAgent,
    persistSettings,
    addSpend,
    resetBudgets,
    setAgents: persistAgents,
  };
}
