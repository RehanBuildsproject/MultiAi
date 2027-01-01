import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Trash2, Eye, EyeOff, Save } from 'lucide-react';
import { maskKey } from './crypto.js';
import { PROVIDER_MODELS, validateCustomEndpoint } from './providers.js';
import { validateAgent } from './useAgents';

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'gemini', label: 'Gemini' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'anthropic', label: 'Anthropic (Claude)' },
  { value: 'custom', label: 'Custom Endpoint' },
];

const EMPTY_AGENT = {
  provider: 'openai',
  model: 'gpt-4o-mini',
  nickname: '',
  role: '',
  budget: 5,
  apiKey: '',
  customEndpoint: '',
  color: '#2563EB',
  active: true,
};

export default function SettingsModal({
  open,
  onClose,
  agents,
  settings,
  onAddAgent,
  onUpdateAgent,
  onRemoveAgent,
  onSettingsChange,
  onResetBudgets,
  onNotify,
}) {
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_AGENT);
  const [showKey, setShowKey] = useState(false);
  const [tab, setTab] = useState('agents');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [usdRateInput, setUsdRateInput] = useState(String(settings?.usdToInr ?? 84));
  const [globalBudgetInput, setGlobalBudgetInput] = useState(String(settings?.globalBudget ?? 17));
  const [proxyInput, setProxyInput] = useState(settings?.proxyUrl ?? '');
  const panelRef = useRef(null);
  const lastFocusedRef = useRef(null);

  // Sync local inputs when settings change externally / modal opens
  useEffect(() => {
    if (open) {
      setUsdRateInput(String(settings?.usdToInr ?? 84));
      setGlobalBudgetInput(String(settings?.globalBudget ?? 17));
      setProxyInput(settings?.proxyUrl ?? '');
    }
  }, [open, settings?.usdToInr, settings?.globalBudget, settings?.proxyUrl]);

  useEffect(() => {
    if (!open) return undefined;
    lastFocusedRef.current = document.activeElement;
    panelRef.current?.querySelector('button')?.focus();
    const onKey = (e) => { if (e.key === 'Escape' && !saving) onClose(); };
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

  const startEdit = (agent) => {
    setEditing(agent.id);
    setForm({ ...agent });
    setShowKey(false);
    setFormError('');
    setConfirmDeleteId(null);
  };

  const startNew = () => {
    setEditing('new');
    setForm({ ...EMPTY_AGENT });
    setShowKey(false);
    setFormError('');
  };

  const handleProviderChange = (provider) => {
    const models = PROVIDER_MODELS[provider] || [];
    setForm((f) => ({
      ...f,
      provider,
      model: models.includes(f.model) ? f.model : (models[0] || f.model),
    }));
  };

  const save = async () => {
    if (saving) return;
    setFormError('');
    const hasProxy = !!settings?.proxyUrl?.trim();
    if (!form.apiKey?.trim() && !hasProxy) {
      setFormError('A real provider API key is required (or set a Proxy URL in General & Budgets first). Demo responses are not available.');
      return;
    }
    const payload = { ...form, apiKey: form.apiKey?.trim() || 'via-proxy' };
    if (form.provider === 'custom') {
      const check = validateCustomEndpoint(form.customEndpoint);
      if (!check.ok) { setFormError(check.error); return; }
    }
    const check = validateAgent(payload, agents || [], editing === 'new' ? null : editing);
    if (!check.ok) { setFormError(check.error); return; }

    setSaving(true);
    try {
      if (editing === 'new') onAddAgent(payload);
      else onUpdateAgent(editing, payload);
      setEditing(null);
      onNotify?.('Agent saved.');
    } catch (e) {
      setFormError(e?.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  const modelHints = PROVIDER_MODELS[form.provider] || [];
  const modelInList = modelHints.includes(form.model);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and agents"
      onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
    >
      <div ref={panelRef} className="w-full max-w-2xl max-h-[92dvh] rounded-2xl bg-card border border-cardHover shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-cardHover">
          <h2 className="text-lg font-semibold">Settings &amp; Agents</h2>
          <button onClick={onClose} disabled={saving} className="p-1.5 text-muted hover:text-text min-h-[40px] min-w-[40px] flex items-center justify-center disabled:opacity-40" aria-label="Close settings">
            <X size={20} />
          </button>
        </div>

        <div className="flex border-b border-cardHover" role="tablist" aria-label="Settings tabs">
          <button
            role="tab"
            aria-selected={tab === 'agents'}
            onClick={() => setTab('agents')}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition min-h-[44px] ${
              tab === 'agents' ? 'border-primary text-text' : 'border-transparent text-muted hover:text-text'
            }`}
          >
            AI Roster
          </button>
          <button
            role="tab"
            aria-selected={tab === 'general'}
            onClick={() => setTab('general')}
            className={`px-5 py-2.5 text-sm font-medium border-b-2 transition min-h-[44px] ${
              tab === 'general' ? 'border-primary text-text' : 'border-transparent text-muted hover:text-text'
            }`}
          >
            General &amp; Budgets
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <p className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 mb-4">
            Security note: keys are stored encrypted in this browser only, but decryption happens in-page — anyone with access to this device/browser profile can read them. Use a trusted device, and prefer provider keys with spend limits.
          </p>

          {tab === 'agents' && (
            <div className="space-y-4">
              {(agents || []).map((a) => (
                <div key={a.id} className="rounded-xl border border-cardHover bg-background p-4">
                  {editing === a.id ? (
                    <AgentForm
                      form={form}
                      setForm={setForm}
                      showKey={showKey}
                      setShowKey={setShowKey}
                      onSave={save}
                      onCancel={() => { setEditing(null); setFormError(''); }}
                      saving={saving}
                      error={formError}
                      onProviderChange={handleProviderChange}
                      modelHints={modelHints}
                      modelInList={modelInList}
                    />
                  ) : (
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-1 h-3 w-3 rounded-full shrink-0" style={{ background: a.color || '#2563EB' }} aria-hidden="true" />
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {a.nickname}{' '}
                              <span className="text-xs text-muted font-normal">({a.provider} · {a.model})</span>
                            </div>
                            <p className="text-xs text-muted mt-1 line-clamp-2 break-words">{a.role}</p>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
                              <span>Budget: ₹{Number(a.budget || 0).toFixed(2)}</span>
                              <span>Key: {a.apiKey === 'via-proxy' ? 'server key (proxy)' : a.apiKey ? maskKey(a.apiKey) : 'not set — re-enter in Edit'}</span>
                              <span>{a.active ? 'Active' : 'Inactive'}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <button onClick={() => startEdit(a)} className="rounded-lg px-2.5 py-1.5 text-xs text-muted hover:bg-cardHover hover:text-text min-h-[36px]">
                            Edit
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(a.id)}
                            className="rounded-lg p-2 text-muted hover:bg-cardHover hover:text-text min-h-[36px] min-w-[36px] flex items-center justify-center"
                            aria-label={`Delete ${a.nickname}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {confirmDeleteId === a.id && (
                        <div className="mt-3 rounded-lg border border-cardHover bg-card p-3 text-xs">
                          <p className="mb-2">Delete agent “{a.nickname}” permanently? Its saved key and spend record will be removed.</p>
                          <div className="flex gap-2">
                            <button
                              onClick={() => { onRemoveAgent(a.id); setConfirmDeleteId(null); onNotify?.(`Agent ${a.nickname} deleted.`); }}
                              className="rounded-md bg-red-600 px-3 py-1.5 text-white font-medium min-h-[36px]"
                            >
                              Delete
                            </button>
                            <button onClick={() => setConfirmDeleteId(null)} className="rounded-md bg-cardHover px-3 py-1.5 min-h-[36px]">
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {editing === 'new' ? (
                <div className="rounded-xl border border-primary/40 bg-background p-4">
                  <AgentForm
                    form={form}
                    setForm={setForm}
                    showKey={showKey}
                    setShowKey={setShowKey}
                    onSave={save}
                    onCancel={() => { setEditing(null); setFormError(''); }}
                    saving={saving}
                    error={formError}
                    onProviderChange={handleProviderChange}
                    modelHints={modelHints}
                    modelInList={modelInList}
                  />
                </div>
              ) : (
                <button
                  onClick={startNew}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-cardHover py-3 text-sm text-muted hover:border-primary hover:text-primary transition min-h-[48px]"
                >
                  <Plus size={16} /> Add AI Agent
                </button>
              )}
            </div>
          )}

          {tab === 'general' && (
            <div className="space-y-6">
              <div>
                <label htmlFor="proxy-url" className="text-sm font-medium">Proxy URL (Cloudflare Worker)</label>
                <input
                  id="proxy-url"
                  type="url"
                  value={proxyInput}
                  onChange={(e) => setProxyInput(e.target.value)}
                  onBlur={() => {
                    const v = proxyInput.trim();
                    if (!v) { onSettingsChange({ ...settings, proxyUrl: '' }); return; }
                    try {
                      const u = new URL(v);
                      const isLocal = ['localhost', '127.0.0.1'].includes(u.hostname);
                      if (u.protocol !== 'https:' && !isLocal) throw new Error('https required');
                      onSettingsChange({ ...settings, proxyUrl: v });
                      onNotify?.('Proxy URL saved.');
                    } catch {
                      setProxyInput(settings?.proxyUrl ?? '');
                      onNotify?.('Invalid proxy URL — it must look like https://your-proxy.your-subdomain.workers.dev');
                    }
                  }}
                  placeholder="https://multiai-proxy.you.workers.dev"
                  className="mt-1 w-full rounded-lg bg-background border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
                />
                <p className="text-xs text-muted mt-1">
                  Free Cloudflare Worker proxy (see README setup steps). When set, API calls go through it and the real
                  keys stay in Cloudflare secrets — agent key field can stay empty. Leave blank to call providers directly from the browser.
                </p>
              </div>

              <div>
                <label htmlFor="usd-rate" className="text-sm font-medium">USD → INR rate</label>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-muted text-sm">1 USD =</span>
                  <input
                    id="usd-rate"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={usdRateInput}
                    onChange={(e) => setUsdRateInput(e.target.value)}
                    onBlur={() => {
                      const v = Number(usdRateInput);
                      if (Number.isFinite(v) && v > 0) onSettingsChange({ ...settings, usdToInr: v });
                      else setUsdRateInput(String(settings?.usdToInr ?? 84));
                    }}
                    className="w-24 rounded-lg bg-background border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[40px]"
                  />
                  <span className="text-muted text-sm">INR</span>
                </div>
                <p className="text-xs text-muted mt-1">Spend is an estimate — set this to today&apos;s rate for accuracy.</p>
              </div>

              <div>
                <label className="flex items-center gap-3 cursor-pointer mb-3 min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={!!settings.useGlobalBudget}
                    onChange={(e) => onSettingsChange({ ...settings, useGlobalBudget: e.target.checked })}
                    className="h-4 w-4 rounded accent-primary shrink-0"
                  />
                  <div>
                    <div className="text-sm font-medium">Use shared global budget</div>
                    <div className="text-xs text-muted">All agents draw from one pool instead of individual caps.</div>
                  </div>
                </label>
                {settings.useGlobalBudget && (
                  <div className="ml-7 flex items-center gap-2">
                    <span className="text-sm text-muted">₹</span>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={globalBudgetInput}
                      onChange={(e) => setGlobalBudgetInput(e.target.value)}
                      onBlur={() => {
                        const v = Number(globalBudgetInput);
                        if (Number.isFinite(v) && v >= 0) onSettingsChange({ ...settings, globalBudget: v });
                        else setGlobalBudgetInput(String(settings?.globalBudget ?? 17));
                      }}
                      className="w-28 rounded-lg bg-background border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[40px]"
                      aria-label="Global budget in rupees"
                    />
                  </div>
                )}
              </div>

              <div>
                <button
                  onClick={() => { onResetBudgets(); onNotify?.('All spent budgets reset to ₹0.'); }}
                  className="rounded-lg bg-cardHover px-4 py-2 text-sm hover:bg-cardHover/80 min-h-[44px]"
                >
                  Reset all spent budgets to ₹0
                </button>
                <p className="text-xs text-muted mt-1">This only resets the local tracker — it does not refund provider billing.</p>
              </div>

              <div className="border-t border-cardHover pt-4">
                <DangerZone onNotify={onNotify} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DangerZone({ onNotify }) {
  const [confirming, setConfirming] = useState(false);
  const clearAll = () => {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('multiai')) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
      onNotify?.('All local MultiAi data cleared. Reloading…');
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      onNotify?.('Could not clear data: ' + (e?.message || String(e)));
    }
  };
  return (
    <div>
      <h3 className="text-sm font-medium text-red-400 mb-1">Danger zone</h3>
      <p className="text-xs text-muted mb-2">Clear all agents, settings and spend stored in this browser. Chats in IndexedDB are not removed by this button — delete chats from the sidebar.</p>
      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="rounded-lg border border-red-500/50 text-red-400 px-4 py-2 text-sm min-h-[44px]">
          Clear all local data…
        </button>
      ) : (
        <div className="flex gap-2">
          <button onClick={clearAll} className="rounded-lg bg-red-600 text-white px-4 py-2 text-sm font-medium min-h-[44px]">
            Yes, clear everything
          </button>
          <button onClick={() => setConfirming(false)} className="rounded-lg bg-cardHover px-4 py-2 text-sm min-h-[44px]">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

function AgentForm({ form, setForm, showKey, setShowKey, onSave, onCancel, saving, error, onProviderChange, modelHints, modelInList }) {
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  return (
    <div className="space-y-3">
      {error && (
        <div role="alert" className="rounded-lg bg-red-500/10 border border-red-500/40 text-red-300 px-3 py-2 text-xs">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="agent-nickname" className="text-xs text-muted">Nickname *</label>
          <input
            id="agent-nickname"
            value={form.nickname}
            onChange={(e) => set({ nickname: e.target.value })}
            placeholder="e.g. ghop"
            maxLength={32}
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          />
          <p className="text-[11px] text-muted mt-0.5">Used in pipelines like “ghop: do X”. Letters, numbers, _ - only.</p>
        </div>
        <div>
          <label htmlFor="agent-provider" className="text-xs text-muted">Provider</label>
          <select
            id="agent-provider"
            value={form.provider}
            onChange={(e) => onProviderChange(e.target.value)}
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          >
            {PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="agent-model" className="text-xs text-muted">Model ID *</label>
          <input
            id="agent-model"
            value={form.model}
            onChange={(e) => set({ model: e.target.value })}
            placeholder={modelHints[0] || 'exact-model-id-from-provider'}
            list="model-hints"
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          />
          <datalist id="model-hints">
            {modelHints.map((m) => <option key={m} value={m} />)}
          </datalist>
          {modelHints.length > 0 && !modelInList && (
            <p className="text-[11px] text-amber-300/80 mt-0.5">This model isn&apos;t in the known list for {form.provider} — double-check it exists on your account.</p>
          )}
        </div>
        <div>
          <label htmlFor="agent-budget" className="text-xs text-muted">Budget (₹)</label>
          <input
            id="agent-budget"
            type="number"
            min="0"
            step="0.5"
            value={form.budget}
            onChange={(e) => set({ budget: e.target.value === '' ? '' : Number(e.target.value) })}
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          />
          <p className="text-[11px] text-muted mt-0.5">0 = no spend allowed for this agent (per-agent mode).</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="agent-color" className="text-xs text-muted">Color tag</label>
          <div className="mt-1 flex items-center gap-2">
            <input
              id="agent-color"
              type="color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.color || '') ? form.color : '#2563EB'}
              onChange={(e) => set({ color: e.target.value })}
              className="h-[44px] w-14 rounded-lg bg-card border border-cardHover cursor-pointer shrink-0"
            />
            <input
              type="text"
              value={form.color || ''}
              onChange={(e) => set({ color: e.target.value })}
              placeholder="#2563EB"
              aria-label="Color hex value"
              className="flex-1 rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
            />
          </div>
        </div>
        <div>
          <label htmlFor="agent-temp" className="text-xs text-muted">Temperature (0–2)</label>
          <input
            id="agent-temp"
            type="number"
            min="0"
            max="2"
            step="0.1"
            value={form.temperature ?? 0.7}
            onChange={(e) => set({ temperature: Number(e.target.value) })}
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          />
        </div>
      </div>

      {form.provider === 'custom' && (
        <div>
          <label htmlFor="agent-endpoint" className="text-xs text-muted">Custom Endpoint URL *</label>
          <input
            id="agent-endpoint"
            value={form.customEndpoint}
            onChange={(e) => set({ customEndpoint: e.target.value })}
            placeholder="https://api.example.com/v1/chat/completions"
            className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px]"
          />
          <p className="text-[11px] text-muted mt-0.5">Must be an OpenAI-compatible HTTPS endpoint (http allowed only for localhost).</p>
        </div>
      )}

      <div>
        <label htmlFor="agent-key" className="text-xs text-muted">API Key *</label>
        <div className="mt-1 flex gap-2">
          <input
            id="agent-key"
            type={showKey ? 'text' : 'password'}
            autoComplete="off"
            value={form.apiKey}
            onChange={(e) => set({ apiKey: e.target.value })}
            placeholder="sk-... or AIza..."
            className="flex-1 rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary min-h-[44px] min-w-0"
          />
          <button
            type="button"
            onClick={() => setShowKey((s) => !s)}
            className="p-2 rounded-lg bg-cardHover text-muted hover:text-text min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
            aria-label={showKey ? 'Hide API key' : 'Show API key'}
          >
            {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="text-[11px] text-muted mt-0.5">Sent directly to the provider from your browser. Never share screenshots showing this key.</p>
      </div>

      <div>
        <label htmlFor="agent-role" className="text-xs text-muted">Role / System instruction</label>
        <textarea
          id="agent-role"
          value={form.role}
          onChange={(e) => set({ role: e.target.value.slice(0, 4000) })}
          rows={3}
          maxLength={4000}
          placeholder="Only design UI. Never write backend code."
          className="mt-1 w-full rounded-lg bg-card border border-cardHover px-3 py-1.5 text-sm outline-none focus:border-primary resize-none"
        />
        <p className="text-[11px] text-muted mt-0.5">{(form.role || '').length}/4000</p>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onCancel} disabled={saving} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-text min-h-[44px] disabled:opacity-40">
          Cancel
        </button>
        <button
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium hover:bg-primary/90 min-h-[44px] disabled:opacity-50"
        >
          <Save size={14} /> {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
