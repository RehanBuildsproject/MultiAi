import React, { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react';
import { Menu, Send, Loader2, ToggleLeft, ToggleRight, Square } from 'lucide-react';
import Sidebar from './Sidebar';
import BudgetBar from './BudgetBar';
import AgentPills from './AgentPills';
import ChatMessage from './ChatMessage';
import ErrorBoundary from './ErrorBoundary';
import FileUploader from './FileUploader';
import Toast from './Toast';
import { useAgents } from './useAgents';
import { useChat } from './useChat';
import { callProvider, estimateCostUSD } from './providers.js';
import { usdToInr, isExhausted, findCheapestAvailable, sanitizeAmount } from './budget.js';
import { isCasualMessage, parsePipeline } from './intent.js';

// Code-split heavy modals out of the initial bundle
const SettingsModal = lazy(() => import('./SettingsModal'));
const GuideModal = lazy(() => import('./GuideModal'));
const Onboarding = lazy(() => import('./Onboarding'));
const BudgetExhaustedModal = lazy(() => import('./BudgetExhaustedModal'));

const MAX_INPUT_CHARS = 12000;
const SIDEBAR_KEY = 'multiai_sidebar_open';
const costOfAgent = (a) => estimateCostUSD(a.model, 1000, 1000);

export default function App() {
  const {
    agents, settings, spent, globalSpent, loaded, loadError, setLoadError,
    addAgent, updateAgent, removeAgent, toggleAgent,
    persistSettings, addSpend, resetBudgets,
  } = useAgents();

  const {
    chats, currentId, messages, loading, setLoading,
    createChat, selectChat, appendMessage, updateLastAssistant, removeChat,
  } = useChat();

  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try { return localStorage.getItem(SIDEBAR_KEY) !== '0'; } catch { return true; }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [input, setInput] = useState('');
  const [files, setFiles] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [exhausted, setExhausted] = useState(null);
  const [onboarding, setOnboarding] = useState(false);
  const [stopping, setStopping] = useState(false);

  const bottomRef = useRef(null);
  const abortRef = useRef(null);
  const toastIdRef = useRef(0);
  const stickToBottomRef = useRef(true);
  const messagesContainerRef = useRef(null);
  const exhaustedRef = useRef(null);
  exhaustedRef.current = exhausted;

  const pushToast = useCallback((text) => {
    if (!text) return;
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, text: String(text) }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => {
      const target = prev.find((t) => String(t.id) === String(id));
      if (target) return prev.filter((t) => t.id !== target.id);
      return prev.slice(1);
    });
  }, []);

  useEffect(() => {
    if (loadError) { pushToast(loadError); setLoadError(''); }
  }, [loadError, pushToast, setLoadError]);

  useEffect(() => {
    if (loaded && !settings.onboardingDone && agents.length === 0) setOnboarding(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

  useEffect(() => {
    try { localStorage.setItem(SIDEBAR_KEY, sidebarOpen ? '1' : '0'); } catch { /* ignore */ }
  }, [sidebarOpen]);

  const handleScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  useEffect(() => {
    if (stickToBottomRef.current) bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  // Cleanup: cancel in-flight work + settle any pending budget prompt on unmount
  useEffect(() => () => {
    abortRef.current?.abort();
    if (exhaustedRef.current) exhaustedRef.current.resolve('skip');
  }, []);

  const finishOnboarding = useCallback(() => {
    setOnboarding(false);
    persistSettings({ ...settings, onboardingDone: true });
  }, [settings, persistSettings]);

  const waitForDecision = useCallback((payload) => new Promise((resolve) => {
    setExhausted({ ...payload, resolve });
  }), []);

  const runPipeline = useCallback(async (userText, activeAgents, signal) => {
    const rate = Number(settings.usdToInr) > 0 ? Number(settings.usdToInr) : 84;
    const useGlobal = !!settings.useGlobalBudget;

    const isExhaustedFor = (agent) => useGlobal
      ? isExhausted(settings.globalBudget, globalSpent)
      : isExhausted(agent.budget || 0, spent[agent.id] || 0);

    let stepsPool = activeAgents;
    if (isCasualMessage(userText)) {
      const cheapest = findCheapestAvailable(stepsPool, spent, settings.globalBudget, globalSpent, useGlobal, costOfAgent);
      if (!cheapest) { pushToast('No active agents with remaining budget.'); return; }
      pushToast('Casual chat detected — only cheapest AI used to save ₹');
      stepsPool = [cheapest];
    }

    let steps = parsePipeline(userText, stepsPool);
    if (steps.length === 0) {
      if (settings.mode === 'single') {
        const one = findCheapestAvailable(stepsPool, spent, settings.globalBudget, globalSpent, useGlobal, costOfAgent) || stepsPool[0];
        if (one) steps = [{ agent: one, instruction: userText }];
      } else {
        steps = stepsPool.map((a) => ({ agent: a, instruction: userText }));
      }
    }
    if (steps.length === 0) { pushToast('No active agents selected. Enable an agent with a key in Settings.'); return; }

    const timeline = steps.map((s) => ({ nickname: s.agent.nickname, status: 'pending' }));
    await appendMessage({ role: 'assistant', content: '', agentLogs: [], timeline });

    const agentLogs = [];
    let previousOutput = '';

    const flush = (patch = {}) => updateLastAssistant({
      timeline: [...timeline],
      agentLogs: [...agentLogs],
      ...patch,
    });

    for (let i = 0; i < steps.length; i++) {
      if (signal?.aborted) {
        timeline[i] = { ...timeline[i], status: 'skipped' };
        await flush({ content: agentLogs.length ? combinedText(agentLogs, steps.length) : 'Stopped by user.' });
        break;
      }
      let { agent, instruction } = steps[i];

      // Budget gate (per-agent in per-agent mode; pool in global mode)
      if (isExhaustedFor(agent)) {
        const decision = await waitForDecision({ agent, reason: 'budget' });
        setExhausted(null);
        if (signal?.aborted || decision === 'skip') {
          timeline[i] = { ...timeline[i], status: 'skipped' };
          await flush(); continue;
        }
        if (decision === 'reassign') {
          const alt = findCheapestAvailable(
            agents.filter((a) => a.id !== agent.id && a.active && !isExhaustedFor(a)),
            spent, settings.globalBudget, globalSpent, useGlobal, costOfAgent,
          );
          if (!alt) { timeline[i] = { ...timeline[i], status: 'skipped' }; await flush(); continue; }
          agent = alt; steps[i] = { agent: alt, instruction };
          timeline[i] = { nickname: alt.nickname, status: 'working' };
        }
        if (decision?.type === 'increase') {
          try {
            if (useGlobal) persistSettings({ ...settings, globalBudget: sanitizeAmount((settings.globalBudget || 0) + (decision.amount || 0)) });
            else updateAgent(agent.id, { budget: sanitizeAmount((agent.budget || 0) + (decision.amount || 0)) });
          } catch (e) { pushToast(e?.message || String(e)); }
        }
      }

      timeline[i] = { ...timeline[i], nickname: agent.nickname, status: 'working' };
      await flush({ content: agentLogs.length ? combinedText(agentLogs, steps.length) : '…' });

      const fileContext = (files || [])
        .filter((f) => f.textExcerpt)
        .map((f) => `\n\n--- Attached file: ${f.name} ---\n${f.textExcerpt}`)
        .join('');

      const messagesForCall = [{
        role: 'user',
        content: (previousOutput
          ? `Previous AI output:\n${previousOutput}\n\nYour task: ${instruction}`
          : instruction) + fileContext,
      }];

      const invoke = () => callProvider({
        provider: agent.provider,
        apiKey: agent.apiKey,
        model: agent.model,
        system: agent.role,
        messages: messagesForCall,
        customEndpoint: agent.customEndpoint,
        temperature: Number.isFinite(Number(agent.temperature)) ? Number(agent.temperature) : 0.7,
        signal,
        proxyUrl: settings.proxyUrl || '',
      });

      let result;
      try {
        if (!agent.apiKey?.trim() && !settings.proxyUrl?.trim()) {
          result = { content: '', error: `API key missing for ${agent.nickname}. Add a valid key in Settings before running this agent.` };
        } else if (agent.provider === 'custom' && !agent.customEndpoint?.trim()) {
          result = { content: '', error: `Custom endpoint missing for ${agent.nickname}. Add a valid HTTPS endpoint in Settings.` };
        } else {
          result = await invoke();
        }
      } catch (err) {
        result = { content: '', error: err.message || String(err) };
      }

      if (result.rateLimited && !signal?.aborted) {
        const decision = await waitForDecision({ agent, reason: 'rate', retryAfterMs: result.retryAfterMs });
        setExhausted(null);
        if (decision === 'skip' || signal?.aborted) {
          timeline[i] = { ...timeline[i], status: 'skipped' };
          await flush(); continue;
        }
        if (decision === 'reassign') {
          const alt = findCheapestAvailable(
            agents.filter((a) => a.id !== agent.id && a.active && !isExhaustedFor(a)),
            spent, settings.globalBudget, globalSpent, useGlobal, costOfAgent,
          );
          if (alt) {
            try { result = await callProvider({ ...baseCallArgs(alt, settings.proxyUrl), messages: messagesForCall, signal }); agent = alt; }
            catch (err) { result = { content: '', error: err.message || String(err) }; }
          } else {
            timeline[i] = { ...timeline[i], status: 'skipped' }; await flush(); continue;
          }
        } else {
          // wait → retry once
          try { result = await invoke(); } catch (err) { result = { content: '', error: err.message || String(err) }; }
        }
      }

      if (signal?.aborted) {
        timeline[i] = { ...timeline[i], status: 'skipped' };
        await flush({ content: agentLogs.length ? combinedText(agentLogs, steps.length) : 'Stopped by user.' });
        break;
      }

      if (result.error && !result.content) result.content = `[Error from ${agent.nickname}]: ${result.error}`;
      if (!result.content?.trim()) result.content = `[${agent.nickname} returned an empty response.]`;

      const costInr = usdToInr(estimateCostUSD(agent.model, result.usage?.prompt_tokens || 0, result.usage?.completion_tokens || 0), rate);
      if (costInr > 0) addSpend(agent.id, costInr);

      agentLogs.push({ nickname: agent.nickname, color: agent.color, content: result.content, cost: costInr });
      previousOutput = result.content;
      timeline[i] = { ...timeline[i], status: 'done' };
      await flush({ content: combinedText(agentLogs, steps.length) });
    }
  }, [
    agents, settings, spent, globalSpent, files,
    appendMessage, updateLastAssistant, addSpend, updateAgent, persistSettings,
    pushToast, waitForDecision,
  ]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    if (text.length > MAX_INPUT_CHARS) { pushToast(`Message is too long (max ${MAX_INPUT_CHARS} characters).`); return; }

    let chatId = currentId;
    if (!chatId) chatId = await createChat(text.slice(0, 40));

    const controller = new AbortController();
    abortRef.current = controller;
    setStopping(false);
    setInput('');
    await appendMessage({ role: 'user', content: text });
    setLoading(true);
    try {
      await runPipeline(text, agents.filter((a) => a.active), controller.signal);
    } catch (e) {
      console.error(e);
      await appendMessage({ role: 'assistant', content: 'Something went wrong: ' + (e?.message || String(e)) });
    } finally {
      setLoading(false);
      setStopping(false);
      setFiles([]);
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const handleStop = () => {
    setStopping(true);
    abortRef.current?.abort();
    if (exhaustedRef.current) {
      exhaustedRef.current.resolve('skip');
      setExhausted(null);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleExhausted = (action, amount) => {
    const current = exhaustedRef.current;
    if (!current) return;
    if (action === 'increase') current.resolve({ type: 'increase', amount: sanitizeAmount(amount) });
    else current.resolve(action);
    setExhausted(null);
  };

  if (!loaded) {
    return (
      <div className="h-full flex items-center justify-center bg-background" role="status" aria-label="Loading">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <div className="h-full flex bg-background text-text overflow-hidden">
      <Sidebar
        chats={chats}
        currentId={currentId}
        onNewChat={() => createChat()}
        onSelectChat={selectChat}
        onDeleteChat={removeChat}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
        collapsed={!sidebarOpen}
        onToggle={() => setSidebarOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between px-3 sm:px-4 py-3 border-b border-cardHover bg-card/50 gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              className="p-1.5 rounded-lg text-muted hover:text-text hover:bg-cardHover min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
              aria-label="Toggle sidebar"
            >
              <Menu size={18} />
            </button>
            <span className="text-sm font-medium truncate">
              {chats.find((c) => c.id === currentId)?.title || 'MultiAi Workspace'}
            </span>
          </div>
          <BudgetBar agents={agents} spent={spent} globalSpent={globalSpent} settings={settings} />
        </header>

        <div ref={messagesContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto px-3 sm:px-4 py-6 space-y-6">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div className="h-16 w-16 rounded-2xl bg-primary/20 flex items-center justify-center mb-4" aria-hidden="true">
                <span className="text-2xl font-bold text-primary">M</span>
              </div>
              <h1 className="text-xl font-semibold mb-2">MultiAi Workspace</h1>
              <p className="text-muted text-sm max-w-md">
                Connect your real AI provider accounts, assign roles and budgets in ₹, then let them collaborate on a single prompt. Every response comes from a configured provider API.
              </p>
              {agents.length === 0 && (
                <button onClick={() => setSettingsOpen(true)} className="mt-4 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium hover:bg-primary/90 min-h-[44px]">
                  Add your first agent
                </button>
              )}
            </div>
          )}
          {messages.map((m) => (
            <ErrorBoundary key={m.id || `${m.role}-${m.ts || ''}`}>
              <ChatMessage message={m} />
            </ErrorBoundary>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-muted text-sm" role="status">
              <Loader2 size={16} className="animate-spin text-primary" />
              Agents are working… {stopping ? '(stopping…)' : ''}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-cardHover bg-card px-3 sm:px-4 py-3">
          <div className="max-w-3xl mx-auto space-y-2">
            <AgentPills agents={agents} onToggle={toggleAgent} />
            <div className="flex items-center gap-3 text-xs">
              <button
                onClick={() => persistSettings({ ...settings, mode: settings.mode === 'team' ? 'single' : 'team' })}
                className="flex items-center gap-1.5 text-muted hover:text-text min-h-[36px] px-1"
                aria-label={`Mode: ${settings.mode}. Click to switch.`}
              >
                {settings.mode === 'team' ? <ToggleRight size={18} className="text-primary" /> : <ToggleLeft size={18} />}
                {settings.mode === 'team' ? 'Team Mode' : 'Single Mode'}
              </button>
              <span className="text-muted hidden sm:inline">{input.length}/{MAX_INPUT_CHARS}</span>
            </div>

            <div className="flex items-end gap-1 sm:gap-2 rounded-2xl bg-background border border-cardHover focus-within:border-primary/60 px-2 sm:px-3 py-2">
              <FileUploader chatId={currentId} files={files} setFiles={setFiles} onError={pushToast} />
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, MAX_INPUT_CHARS))}
                onKeyDown={handleKey}
                placeholder="Message MultiAi… (use nickname: instruction for sequential pipeline)"
                rows={1}
                aria-label="Message MultiAi"
                className="flex-1 bg-transparent text-sm outline-none resize-none max-h-40 py-2 placeholder:text-muted min-w-0"
                style={{ minHeight: 24 }}
              />
              {loading ? (
                <button
                  onClick={handleStop}
                  className="p-2 rounded-xl bg-red-600 text-white hover:bg-red-500 transition min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                  aria-label="Stop generation"
                  title="Stop generation"
                >
                  <Square size={16} />
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="p-2 rounded-xl bg-primary text-white disabled:opacity-40 hover:bg-primary/90 transition min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
                  aria-label="Send message"
                >
                  <Send size={18} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            agents={agents}
            settings={settings}
            onAddAgent={addAgent}
            onUpdateAgent={updateAgent}
            onRemoveAgent={removeAgent}
            onSettingsChange={persistSettings}
            onResetBudgets={resetBudgets}
            onNotify={pushToast}
          />
        )}
        {guideOpen && <GuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />}
        {onboarding && <Onboarding onFinish={finishOnboarding} />}
        {exhausted && (
          <BudgetExhaustedModal
            agent={exhausted.agent}
            reason={exhausted.reason}
            retryAfterMs={exhausted.retryAfterMs}
            onReassign={() => handleExhausted('reassign')}
            onIncrease={(amt) => handleExhausted('increase', amt)}
            onWait={() => handleExhausted('wait')}
            onSkip={() => handleExhausted('skip')}
            onClose={() => handleExhausted('skip')}
          />
        )}
      </Suspense>

      <Toast toasts={toasts} onClose={dismissToast} />
    </div>
  );
}

function combinedText(agentLogs, stepCount) {
  if (!agentLogs.length) return '';
  if (stepCount === 1) return agentLogs[0].content;
  return agentLogs.map((l) => `**${l.nickname}**:\n${l.content}`).join('\n\n');
}

function baseCallArgs(agent, proxyUrl) {
  return {
    provider: agent.provider,
    apiKey: agent.apiKey,
    model: agent.model,
    system: agent.role,
    customEndpoint: agent.customEndpoint,
    temperature: Number.isFinite(Number(agent.temperature)) ? Number(agent.temperature) : 0.7,
    proxyUrl: proxyUrl || '',
  };
}
