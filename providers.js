/**
 * Real fetch connectors for OpenAI, Gemini, DeepSeek, Anthropic + Custom.
 * All return { content, usage: { prompt_tokens, completion_tokens }, error?, rateLimited?, retryAfterMs?, status? }
 *
 * Fixes: request timeout + AbortSignal support, structured error-body
 * parsing, Retry-After handling, 401/403/400 distinction, content-filter /
 * safety-block detection, Gemini usageMetadata, key sent via header
 * (x-goog-api-key) instead of URL query string, configurable temperature /
 * maxTokens, system-message handling for Gemini, empty-content warnings.
 *
 * PROXY MODE: If `proxyUrl` is set (Settings → General & Budgets), requests
 * go through your Cloudflare Worker proxy (see proxy/worker.js + README).
 * The worker injects the real API key from its server-side secrets, so keys
 * never sit in the browser. Without a proxy, calls go direct (BYOK).
 */

const DEFAULT_ENDPOINTS = {
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/models',
  deepseek: 'https://api.deepseek.com/chat/completions',
  anthropic: 'https://api.anthropic.com/v1/messages',
};

export const DEFAULT_TIMEOUT_MS = 60_000;

export const PROVIDER_MODELS = {
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1', 'gpt-4.1-mini'],
  gemini: ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'],
  deepseek: ['deepseek-chat', 'deepseek-reasoner'],
  anthropic: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
  custom: [],
};

export function validateProxyUrl(proxyUrl) {
  if (!proxyUrl?.trim()) return { ok: true, url: '' };
  try {
    const u = new URL(proxyUrl.trim());
    const isLocal = ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
    if (u.protocol !== 'https:' && !isLocal) return { ok: false, error: 'Proxy URL must use HTTPS (http allowed only for localhost).' };
    return { ok: true, url: u.toString().replace(/\/$/, '') };
  } catch { return { ok: false, error: 'Proxy URL is not a valid URL.' }; }
}

export function proxifyUrl(targetUrl, proxyUrl) {
  const p = validateProxyUrl(proxyUrl);
  if (!p.ok || !p.url) return targetUrl;
  const u = new URL(p.url);
  u.searchParams.set('url', targetUrl);
  return u.toString();
}

export class ProviderError extends Error {
  constructor(message, { status, retryAfterMs, body } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
    this.retryAfterMs = retryAfterMs;
    this.body = body;
  }
}

function parseRetryAfterMs(res) {
  const raw = res.headers?.get?.('retry-after');
  if (!raw) return undefined;
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) return Math.round(secs * 1000);
  const dateMs = Date.parse(raw);
  if (!Number.isNaN(dateMs)) return Math.max(0, dateMs - Date.now());
  return undefined;
}

async function readError(res) {
  const retryAfterMs = parseRetryAfterMs(res);
  let text = '';
  try { text = await res.text(); } catch { text = ''; }
  let detail = text;
  try {
    const json = text ? JSON.parse(text) : null;
    detail =
      json?.error?.message ||
      json?.error?.code ||
      json?.message ||
      (json ? JSON.stringify(json).slice(0, 300) : text);
  } catch { /* keep raw text */ }
  let message;
  if (res.status === 401) message = `Authentication failed (401): your API key was rejected. ${detail || ''}`.trim();
  else if (res.status === 403) message = `Permission denied (403): the key/account cannot use this model or endpoint. ${detail || ''}`.trim();
  else if (res.status === 404) message = `Model or endpoint not found (404). Check the model ID for your account. ${detail || ''}`.trim();
  else if (res.status === 400) message = `Bad request (400): ${detail || res.statusText}`.trim();
  else if (res.status === 429) message = `Rate limit exceeded (429). ${retryAfterMs ? `Retry after ~${Math.ceil(retryAfterMs / 1000)}s.` : ''} ${detail || ''}`.trim();
  else message = `Provider error ${res.status}: ${detail || res.statusText}`.trim();
  return new ProviderError(message, { status: res.status, retryAfterMs, body: text.slice(0, 1000) });
}

function combinedSignal(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const onAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', onAbort);
    },
    wasTimeout: () => timedOut,
  };
}

async function fetchJson(url, options, { timeoutMs = DEFAULT_TIMEOUT_MS, signal } = {}) {
  const combined = combinedSignal(signal, timeoutMs);
  let res;
  try {
    res = await fetch(url, { ...options, signal: combined.signal });
  } catch (err) {
    combined.cleanup();
    if (combined.wasTimeout() || err?.name === 'TimeoutError') {
      throw new ProviderError(`Request timed out after ${Math.round(timeoutMs / 1000)}s. The provider may be slow — try again.`, { status: 0 });
    }
    if (err?.name === 'AbortError') {
      throw new ProviderError('Request cancelled.', { status: 0 });
    }
    // TypeError here usually = network failure OR CORS block (indistinguishable in browser)
    throw new ProviderError(
      'Network request failed. This is often a CORS block or connectivity issue — the provider may not allow direct browser calls (a server proxy would fix this). Original: ' + (err?.message || String(err)),
      { status: 0 }
    );
  }
  combined.cleanup();
  if (!res.ok) throw await readError(res);
  try {
    return await res.json();
  } catch {
    throw new ProviderError('Provider returned a non-JSON response.', { status: res.status });
  }
}

export function validateCustomEndpoint(endpoint) {
  if (!endpoint?.trim()) return { ok: false, error: 'Custom endpoint is required for the Custom provider.' };
  let url;
  try { url = new URL(endpoint.trim()); } catch { return { ok: false, error: 'Custom endpoint must be a valid URL.' }; }
  if (url.protocol !== 'https:') {
    // Allow http only for localhost development
    const isLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);
    if (!isLocal) return { ok: false, error: 'Custom endpoint must use HTTPS (http is allowed only for localhost).' };
  }
  if (url.username || url.password) return { ok: false, error: 'Custom endpoint must not embed credentials in the URL.' };
  return { ok: true, url: url.toString() };
}

export async function callProvider({ provider, apiKey, model, system, messages, customEndpoint, temperature = 0.7, maxTokens, signal, timeoutMs, proxyUrl }) {
  const p = (provider || 'openai').toLowerCase();
  const proxyCheck = validateProxyUrl(proxyUrl);
  if (!proxyCheck.ok) {
    return { content: '', error: proxyCheck.error, usage: { prompt_tokens: 0, completion_tokens: 0 } };
  }
  const hasProxy = !!proxyCheck.url;
  if (!apiKey?.trim() && !hasProxy) {
    return { content: '', error: 'A valid API key is required for real provider requests. (Or set a Proxy URL in Settings → General & Budgets and the proxy server key will be used.)', usage: { prompt_tokens: 0, completion_tokens: 0 } };
  }
  const effectiveKey = apiKey?.trim() || 'via-proxy';
  if (p === 'custom') {
    const check = validateCustomEndpoint(customEndpoint);
    if (!check.ok) return { content: '', error: check.error, usage: { prompt_tokens: 0, completion_tokens: 0 } };
  }
  try {
    if (p === 'openai' || p === 'deepseek' || p === 'custom') {
      const endpoint = p === 'custom' ? validateCustomEndpoint(customEndpoint).url : (p === 'deepseek' ? DEFAULT_ENDPOINTS.deepseek : DEFAULT_ENDPOINTS.openai);
      return await callOpenAICompatible({ endpoint, apiKey: effectiveKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl: proxyCheck.url });
    }
    if (p === 'gemini') return await callGemini({ apiKey: effectiveKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl: proxyCheck.url });
    if (p === 'anthropic') return await callAnthropic({ apiKey: effectiveKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl: proxyCheck.url });
    return { content: '', error: `Unknown provider: ${provider}`, usage: { prompt_tokens: 0, completion_tokens: 0 } };
  } catch (err) {
    const status = err.status;
    return {
      content: '',
      error: err.message || String(err),
      rateLimited: status === 429,
      retryAfterMs: err.retryAfterMs,
      status,
      usage: { prompt_tokens: 0, completion_tokens: 0 },
    };
  }
}

function emptyWarning(context) {
  return `[${context} returned an empty response — the model may have refused, hit a content filter, or produced no text. Try rephrasing.]`;
}

async function callOpenAICompatible({ endpoint, apiKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl }) {
  const body = {
    model: model || 'gpt-4o-mini',
    messages: [
      ...(system ? [{ role: 'system', content: String(system) }] : []),
      ...messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content ?? '') })),
    ],
    temperature: Number.isFinite(Number(temperature)) ? Number(temperature) : 0.7,
    ...(maxTokens ? { max_tokens: maxTokens } : {}),
  };
  const data = await fetchJson(proxifyUrl(endpoint, proxyUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  }, { signal, timeoutMs });

  const choice = data.choices?.[0];
  const finishReason = choice?.finish_reason;
  let content = choice?.message?.content;
  if (Array.isArray(content)) content = content.map((part) => part?.text || '').join('');
  if (typeof content !== 'string' || !content.trim()) {
    content = emptyWarning('Provider') + (finishReason ? ` (finish_reason: ${finishReason})` : '');
  }
  const usage = {
    prompt_tokens: data.usage?.prompt_tokens ?? 0,
    completion_tokens: data.usage?.completion_tokens ?? 0,
  };
  return { content, usage, finishReason };
}

async function callGemini({ apiKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl }) {
  const modelId = (model || 'gemini-2.0-flash').replace(/^models\//, '');
  const url = `${DEFAULT_ENDPOINTS.gemini}/${encodeURIComponent(modelId)}:generateContent`;
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content ?? '') }],
  }));
  const body = {
    contents,
    ...(system ? { systemInstruction: { parts: [{ text: String(system) }] } } : {}),
    generationConfig: {
      temperature: Number.isFinite(Number(temperature)) ? Number(temperature) : 0.7,
      ...(maxTokens ? { maxOutputTokens: maxTokens } : {}),
    },
  };
  // Key via header — never in the URL (URLs get logged)
  const data = await fetchJson(proxifyUrl(url, proxyUrl), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
  }, { signal, timeoutMs });

  const candidate = data.candidates?.[0];
  const blockReason = data.promptFeedback?.blockReason || candidate?.finishReason;
  let content = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
  if (!content.trim()) {
    if (data.promptFeedback?.blockReason) content = `[Gemini blocked this prompt: ${data.promptFeedback.blockReason}. Try rephrasing.]`;
    else if (candidate?.finishReason && candidate.finishReason !== 'STOP') content = `[Gemini stopped without text (finishReason: ${candidate.finishReason}).]`;
    else content = emptyWarning('Gemini');
  }
  const usageMeta = data.usageMetadata || {};
  const prompt_tokens = usageMeta.promptTokenCount ?? (Math.ceil((system || '').length / 4) + messages.reduce((s, m) => s + Math.ceil(String(m.content ?? '').length / 4), 0));
  const completion_tokens = usageMeta.candidatesTokenCount ?? Math.ceil(content.length / 4);
  return { content, usage: { prompt_tokens, completion_tokens }, finishReason: blockReason };
}

async function callAnthropic({ apiKey, model, system, messages, temperature, maxTokens, signal, timeoutMs, proxyUrl }) {
  // Anthropic requires alternating user/assistant turns starting with user.
  // Merge consecutive same-role messages and prepend a user turn if needed.
  const normalized = [];
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'assistant' : 'user';
    const text = String(m.content ?? '');
    if (normalized.length && normalized[normalized.length - 1].role === role) {
      normalized[normalized.length - 1].content += `\n${text}`;
    } else {
      normalized.push({ role, content: text });
    }
  }
  if (normalized.length && normalized[0].role !== 'user') normalized.unshift({ role: 'user', content: 'Please proceed.' });

  const body = {
    model: model || 'claude-3-5-sonnet-20241022',
    max_tokens: maxTokens && Number.isFinite(Number(maxTokens)) ? Number(maxTokens) : 4096,
    ...(system ? { system: String(system) } : {}),
    ...(Number.isFinite(Number(temperature)) ? { temperature: Number(temperature) } : {}),
    messages: normalized,
  };
  const data = await fetchJson(proxifyUrl(DEFAULT_ENDPOINTS.anthropic, proxyUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      // Required for direct browser calls; Anthropic documents this header.
      // Without a proxy this is the only way browser access works.
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(body),
  }, { signal, timeoutMs });

  let content = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text || '').join('');
  if (!content.trim()) content = emptyWarning('Anthropic') + (data.stop_reason ? ` (stop_reason: ${data.stop_reason})` : '');
  const usage = {
    prompt_tokens: data.usage?.input_tokens ?? 0,
    completion_tokens: data.usage?.output_tokens ?? 0,
  };
  return { content, usage, finishReason: data.stop_reason };
}

/** Approximate USD per 1M tokens (input/output). Verify against current provider pricing — rates change. */
export const MODEL_COSTS = {
  'gpt-4o': { input: 2.5, output: 10 },
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4.1': { input: 2, output: 8 },
  'gpt-4.1-mini': { input: 0.4, output: 1.6 },
  'gpt-5': { input: 1.25, output: 10 },
  'gpt-5-mini': { input: 0.25, output: 2 },
  'gemini-2.0-flash': { input: 0.1, output: 0.4 },
  'gemini-2.5-flash': { input: 0.3, output: 2.5 },
  'gemini-1.5-pro': { input: 1.25, output: 5 },
  'gemini-1.5-flash': { input: 0.075, output: 0.3 },
  'deepseek-chat': { input: 0.14, output: 0.28 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
  'claude-3-5-sonnet-20241022': { input: 3, output: 15 },
  'claude-sonnet-4-20250514': { input: 3, output: 15 },
  'claude-3-5-haiku-20241022': { input: 0.8, output: 4 },
  'claude-3-opus-20240229': { input: 15, output: 75 },
  default: { input: 1, output: 3 },
};

export function estimateCostUSD(model, promptTokens, completionTokens) {
  const rates = MODEL_COSTS[model] || MODEL_COSTS.default;
  const p = Number.isFinite(Number(promptTokens)) ? Math.max(0, Number(promptTokens)) : 0;
  const c = Number.isFinite(Number(completionTokens)) ? Math.max(0, Number(completionTokens)) : 0;
  const cost = (p * rates.input + c * rates.output) / 1_000_000;
  return Number.isFinite(cost) && cost > 0 ? cost : 0;
}
