import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser-global stubs so crypto.js runs under Node.
// Node 20+ exposes global crypto.subtle + getRandomValues; we add localStorage/btoa/atob shims.
before(() => {
  const store = new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  if (typeof global.btoa !== 'function') global.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
  if (typeof global.atob !== 'function') global.atob = (s) => Buffer.from(s, 'base64').toString('binary');
});

describe('crypto', () => {
  it('round-trips encrypt/decrypt', async () => {
    const { encryptText, decryptText } = await import('./crypto.js');
    const enc = await encryptText('sk-super-secret-key');
    assert.ok(enc.length > 20);
    assert.ok(!enc.includes('sk-super'));
    assert.equal(await decryptText(enc), 'sk-super-secret-key');
  });

  it('empty plaintext stays empty', async () => {
    const { encryptText, decryptText } = await import('./crypto.js');
    assert.equal(await encryptText(''), '');
    assert.equal(await decryptText(''), '');
  });

  it('tampered ciphertext throws a typed CryptoError (no silent empty string)', async () => {
    const { encryptText, decryptText, CryptoError } = await import('./crypto.js');
    const enc = await encryptText('sk-real');
    await assert.rejects(() => decryptText(enc.slice(0, -6) + 'AAAAAA'), (e) => e instanceof CryptoError);
    await assert.rejects(() => decryptText('!!!not-base64!!!'), (e) => e instanceof CryptoError);
  });

  it('maskKey never reveals the middle', async () => {
    const { maskKey } = await import('./crypto.js');
    assert.equal(maskKey('sk-1234567890'), 'sk-1••••••••7890');
    assert.equal(maskKey('short'), '••••••••');
    assert.equal(maskKey(''), '••••••••');
  });
});
