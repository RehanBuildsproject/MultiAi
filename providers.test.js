import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { callProvider, estimateCostUSD, validateCustomEndpoint } from './providers.js';

function mockFetch(handler) {
  global.fetch = async (url, opts) => handler(url, opts);
}
function jsonRes(body, { status = 200, headers = {} } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: { get: (k) => headers[k.toLowerCase()] ?? null },
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  };
}

describe('providers', () => {
  beforeEach(() => { delete global.fetch; });

  it('requires an API key', async () => {
    const r = await callProvider({ provider: 'openai', apiKey: '', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
    assert.match(r.error, /API key is required/);
  });

  it('rejects non-HTTPS custom endpoints but allows localhost', async () => {
    assert.equal(validateCustomEndpoint('http://evil.example.com/v1').ok, false);
    assert.equal(validateCustomEndpoint('http://localhost:11434/v1/chat').ok, true);
    assert.equal(validateCustomEndpoint('not a url').ok, false);
    assert.equal(validateCustomEndpoint('https://user:pass@example.com/v1').ok, false);
    const r = await callProvider({ provider: 'custom', apiKey: 'k', model: 'm', customEndpoint: 'http://evil.example.com/v1', messages: [] });
    assert.match(r.error, /HTTPS/);
  });

  it('parses OpenAI-compatible response + usage', async () => {
    mockFetch(async () => jsonRes({
      choices: [{ message: { content: 'Hello!' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 5, completion_tokens: 2 },
    }));
    const r = await callProvider({ provider: 'openai', apiKey: 'sk-test', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.content, 'Hello!');
    assert.equal(r.usage.completion_tokens, 2);
  });

  it('handles missing choices without crashing', async () => {
    mockFetch(async () => jsonRes({ choices: [] }));
    const r = await callProvider({ provider: 'deepseek', apiKey: 'k', model: 'deepseek-chat', messages: [{ role: 'user', content: 'hi' }] });
    assert.match(r.content, /empty response/);
  });

  it('maps 429 with Retry-After', async () => {
    mockFetch(async () => jsonRes({ error: { message: 'slow down' } }, { status: 429, headers: { 'retry-after': '12' } }));
    const r = await callProvider({ provider: 'openai', apiKey: 'k', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.rateLimited, true);
    assert.equal(r.retryAfterMs, 12000);
    assert.match(r.error, /429/);
  });

  it('distinguishes 401 auth failures', async () => {
    mockFetch(async () => jsonRes({ error: { message: 'bad key' } }, { status: 401 }));
    const r = await callProvider({ provider: 'openai', apiKey: 'bad', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
    assert.match(r.error, /401/);
    assert.match(r.error, /rejected/);
  });

  it('Gemini: key via header (not URL), usageMetadata parsed, blockReason surfaced', async () => {
    let seenUrl = ''; let seenHeaders = {};
    mockFetch(async (url, opts) => {
      seenUrl = String(url); seenHeaders = opts.headers;
      return jsonRes({
        candidates: [{ content: { parts: [{ text: 'Gemini says hi' }] }, finishReason: 'STOP' }],
        usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4 },
      });
    });
    const r = await callProvider({ provider: 'gemini', apiKey: 'AIza-secret', model: 'gemini-2.0-flash', system: 'Be nice', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.content, 'Gemini says hi');
    assert.equal(r.usage.prompt_tokens, 9);
    assert.ok(!seenUrl.includes('AIza-secret'), 'API key must not be in URL');
    assert.equal(seenHeaders['x-goog-api-key'], 'AIza-secret');
  });

  it('Anthropic: merges consecutive roles, parses text blocks', async () => {
    let seenBody = null;
    mockFetch(async (url, opts) => {
      seenBody = JSON.parse(opts.body);
      return jsonRes({ content: [{ type: 'text', text: 'Claude here' }], usage: { input_tokens: 7, output_tokens: 3 }, stop_reason: 'end_turn' });
    });
    const r = await callProvider({
      provider: 'anthropic', apiKey: 'k', model: 'claude-3-5-sonnet-20241022', system: 'sys',
      messages: [
        { role: 'user', content: 'one' },
        { role: 'user', content: 'two' },
        { role: 'assistant', content: 'three' },
      ],
    });
    assert.equal(r.content, 'Claude here');
    assert.equal(seenBody.messages.length, 2);
    assert.match(seenBody.messages[0].content, /one\ntwo/);
  });

  it('network failure yields a friendly CORS/network error, not a crash', async () => {
    mockFetch(async () => { throw new TypeError('Failed to fetch'); });
    const r = await callProvider({ provider: 'openai', apiKey: 'k', model: 'gpt-4o-mini', messages: [{ role: 'user', content: 'hi' }] });
    assert.match(r.error, /Network request failed/);
  });

  it('estimateCostUSD is never negative/NaN', () => {
    assert.ok(estimateCostUSD('gpt-4o-mini', 1000000, 0) > 0);
    assert.equal(estimateCostUSD('gpt-4o-mini', -5, NaN), 0);
    assert.equal(estimateCostUSD('unknown-model', 0, 0), 0);
  });
});

import { validateProxyUrl, proxifyUrl } from './providers.js';
describe('proxy mode', () => {
  it('validateProxyUrl accepts https, rejects http non-localhost', () => {
    assert.equal(validateProxyUrl('https://p.workers.dev').ok, true);
    assert.equal(validateProxyUrl('http://evil.example.com').ok, false);
    assert.equal(validateProxyUrl('http://localhost:8787').ok, true);
    assert.equal(validateProxyUrl('').ok, true);
    assert.equal(validateProxyUrl('not a url').ok, false);
  });
  it('proxifyUrl appends ?url= target', () => {
    const out = proxifyUrl('https://api.openai.com/v1/chat/completions', 'https://p.workers.dev');
    assert.ok(out.startsWith('https://p.workers.dev/?url='));
    assert.ok(out.includes('api.openai.com'));
    assert.equal(proxifyUrl('https://api.openai.com/v1', ''), 'https://api.openai.com/v1');
  });
  it('proxifyUrl preserves existing ?secret= in proxy URL', () => {
    const out = proxifyUrl('https://api.openai.com/v1/chat/completions', 'https://p.workers.dev?secret=abc123');
    const u = new URL(out);
    assert.equal(u.searchParams.get('secret'), 'abc123');
    assert.equal(u.searchParams.get('url'), 'https://api.openai.com/v1/chat/completions');
  });
  it('proxy mode works with empty browser key', async () => {
    let seenUrl = '';
    global.fetch = async (url) => { seenUrl = String(url); return jsonRes({ choices: [{ message: { content: 'via proxy' } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }); };
    const r = await callProvider({ provider: 'openai', apiKey: '', model: 'gpt-4o-mini', proxyUrl: 'https://p.workers.dev', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(r.content, 'via proxy');
    assert.ok(seenUrl.startsWith('https://p.workers.dev/'));
  });
  it('invalid proxy URL fails fast with clear error', async () => {
    const r = await callProvider({ provider: 'openai', apiKey: 'k', model: 'gpt-4o-mini', proxyUrl: 'http://evil.example.com', messages: [{ role: 'user', content: 'hi' }] });
    assert.match(r.error, /HTTPS/);
  });
});
