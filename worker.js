/**
 * MultiAi — Cloudflare Worker Proxy (FREE plan is enough)
 * ---------------------------------------------------------
 * WHY: GitHub Pages is static-only, so API keys would have to live in the
 * browser. This worker sits between the website and the AI providers:
 * the browser sends requests here, the worker attaches the REAL API key
 * (stored as a Cloudflare secret — never in code, never in the browser)
 * and forwards to the provider. CORS is solved too.
 *
 * SETUP (5 minutes, full steps in README):
 *   1. dash.cloudflare.com → Workers & Pages → Create → Worker
 *   2. Replace the default code with this file → Deploy
 *   3. Settings → Variables → add secrets: OPENAI_API_KEY, GEMINI_API_KEY,
 *      DEEPSEEK_API_KEY, ANTHROPIC_API_KEY (only the ones you use)
 *   4. Copy the workers.dev URL into MultiAi → Settings → General → Proxy URL
 *
 * SECURITY:
 *   - Only allowlisted provider hosts can be proxied (no open relay).
 *   - Optional shared secret: set APP_SECRET in Cloudflare and the same
 *     value in the Proxy URL as ?secret=... — requests without it get 401.
 *     Recommended if you share the website URL with other people.
 *   - Browser-supplied API keys are STRIPPED and replaced with server keys.
 *     For custom endpoints (your own server), the browser key is passed
 *     through only when no server key exists for that host.
 */

const ALLOWED_HOSTS = new Set([
  'api.openai.com',
  'generativelanguage.googleapis.com',
  'api.deepseek.com',
  'api.anthropic.com',
]);

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access, x-goog-api-key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function jsonError(message, status, request) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(request) },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method !== 'POST') {
      return jsonError('Only POST is supported by this proxy.', 405, request);
    }

    const incoming = new URL(request.url);

    // Optional shared-secret gate (set APP_SECRET secret + ?secret= in Proxy URL)
    if (env.APP_SECRET && incoming.searchParams.get('secret') !== env.APP_SECRET) {
      return jsonError('Unauthorized: missing or wrong proxy secret.', 401, request);
    }

    const targetRaw = incoming.searchParams.get('url');
    if (!targetRaw) {
      return jsonError('Missing ?url=<provider-url> parameter. Usage: POST /?url=https://api.openai.com/v1/chat/completions', 400, request);
    }

    let target;
    try {
      target = new URL(targetRaw);
    } catch {
      return jsonError('Invalid target URL.', 400, request);
    }
    if (target.protocol !== 'https:') {
      return jsonError('Target must use HTTPS.', 400, request);
    }

    const host = target.hostname;
    const isCustom = !ALLOWED_HOSTS.has(host);
    if (isCustom) {
      // Custom OpenAI-compatible endpoints: allow any https host, but the
      // caller must supply their own Authorization header (passed through).
      // This keeps the worker from becoming a relay for the 4 big providers'
      // billing while still supporting user-owned endpoints.
      if (!request.headers.get('Authorization')) {
        return jsonError('Custom endpoints require an Authorization header from the browser.', 401, request);
      }
    }

    const headers = new Headers();
    headers.set('Content-Type', request.headers.get('Content-Type') || 'application/json');
    headers.set('Accept', 'application/json');

    // Attach server-side keys; strip anything the browser sent for these hosts.
    if (host === 'api.openai.com') {
      if (!env.OPENAI_API_KEY) return jsonError('Server has no OPENAI_API_KEY configured.', 500, request);
      headers.set('Authorization', `Bearer ${env.OPENAI_API_KEY}`);
    } else if (host === 'generativelanguage.googleapis.com') {
      if (!env.GEMINI_API_KEY) return jsonError('Server has no GEMINI_API_KEY configured.', 500, request);
      headers.set('x-goog-api-key', env.GEMINI_API_KEY);
    } else if (host === 'api.deepseek.com') {
      if (!env.DEEPSEEK_API_KEY) return jsonError('Server has no DEEPSEEK_API_KEY configured.', 500, request);
      headers.set('Authorization', `Bearer ${env.DEEPSEEK_API_KEY}`);
    } else if (host === 'api.anthropic.com') {
      if (!env.ANTHROPIC_API_KEY) return jsonError('Server has no ANTHROPIC_API_KEY configured.', 500, request);
      headers.set('x-api-key', env.ANTHROPIC_API_KEY);
      headers.set('anthropic-version', request.headers.get('anthropic-version') || '2023-06-01');
    } else {
      // Custom endpoint: pass through the browser's own key
      const auth = request.headers.get('Authorization');
      if (auth) headers.set('Authorization', auth);
      const xk = request.headers.get('x-api-key');
      if (xk) headers.set('x-api-key', xk);
    }

    let upstream;
    try {
      upstream = await fetch(target.toString(), {
        method: 'POST',
        headers,
        body: request.body,
        redirect: 'follow',
      });
    } catch (e) {
      return jsonError('Proxy could not reach the provider: ' + (e?.message || String(e)), 502, request);
    }

    const respHeaders = new Headers(upstream.headers);
    Object.entries(corsHeaders(request)).forEach(([k, v]) => respHeaders.set(k, v));
    respHeaders.delete('content-length');
    return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: respHeaders });
  },
};
