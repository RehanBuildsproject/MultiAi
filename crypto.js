/**
 * AES-GCM encryption/decryption using Web Crypto API.
 *
 * HONEST SECURITY NOTE: This is at-rest obfuscation only. The passphrase is
 * embedded in the client bundle (anyone can read it), and the salt lives in
 * localStorage next to the ciphertext. This protects against casual
 * inspection of localStorage values, NOT against XSS, a compromised browser
 * profile, or anyone with access to the device/browser. Real secret
 * protection requires a server-side vault — see README "Limitations".
 *
 * Fixes applied: typed errors (no silent '' on decrypt failure), strict salt
 * validation, chunked base64 (no stack overflow on large strings), derived
 * key caching, feature detection for non-secure contexts, higher PBKDF2
 * iteration count.
 */

const APP_PASSPHRASE = 'MultiAi-Local-Encryption-v1';
const SALT_KEY = 'multiai_crypto_salt';
const PBKDF2_ITERATIONS = 600_000; // OWASP 2023 recommendation for PBKDF2-HMAC-SHA256
const SALT_BYTES = 16;

export class CryptoError extends Error {
  constructor(message, code = 'CRYPTO_ERROR', cause) {
    super(message);
    this.name = 'CryptoError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

export function isCryptoAvailable() {
  return typeof crypto !== 'undefined' && !!crypto.subtle && typeof crypto.getRandomValues === 'function';
}

function assertCryptoAvailable() {
  if (!isCryptoAvailable()) {
    throw new CryptoError(
      'Web Crypto is unavailable. Open this app over HTTPS (or localhost) in a modern browser — encryption does not work in non-secure contexts.',
      'CRYPTO_UNAVAILABLE'
    );
  }
}

function parseSaltHex(salt) {
  if (typeof salt !== 'string' || !/^[0-9a-fA-F]+$/.test(salt) || salt.length % 2 !== 0) {
    throw new CryptoError('Stored encryption salt is corrupted. Your saved API keys cannot be decrypted; please re-enter them in Settings.', 'SALT_CORRUPT');
  }
  const bytes = new Uint8Array(salt.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(salt.slice(i * 2, i * 2 + 2), 16);
  }
  if (bytes.length < 8) {
    throw new CryptoError('Stored encryption salt is too short/corrupted. Please re-enter your API keys in Settings.', 'SALT_CORRUPT');
  }
  return bytes;
}

function getOrCreateSalt() {
  let salt = null;
  try {
    salt = localStorage.getItem(SALT_KEY);
  } catch {
    throw new CryptoError('localStorage is unavailable (private browsing?). API keys cannot be saved securely in this context.', 'STORAGE_UNAVAILABLE');
  }
  if (!salt) {
    const arr = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
    salt = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem(SALT_KEY, salt);
    } catch {
      throw new CryptoError('Could not persist encryption salt (storage quota/blocked). API keys were not saved.', 'STORAGE_UNAVAILABLE');
    }
  }
  return parseSaltHex(salt);
}

let cachedKeyPromise = null;

async function deriveKey() {
  assertCryptoAvailable();
  if (!cachedKeyPromise) {
    cachedKeyPromise = (async () => {
      const enc = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(APP_PASSPHRASE), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: getOrCreateSalt(), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );
    })();
    cachedKeyPromise.catch(() => { cachedKeyPromise = null; });
  }
  return cachedKeyPromise;
}

export function clearKeyCache() {
  cachedKeyPromise = null;
}

function bytesToBase64(bytes) {
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function encryptText(plainText) {
  if (!plainText) return '';
  try {
    const key = await deriveKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plainText));
    const combined = new Uint8Array(iv.length + cipher.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(cipher), iv.length);
    return bytesToBase64(combined);
  } catch (e) {
    if (e instanceof CryptoError) throw e;
    throw new CryptoError('API key encryption failed. The key was not saved. Use a supported secure browser context and try again.', 'ENCRYPT_FAILED', e);
  }
}

export async function decryptText(cipherText) {
  if (!cipherText) return '';
  try {
    const key = await deriveKey();
    const data = base64ToBytes(cipherText);
    if (data.length <= 12) throw new Error('ciphertext too short');
    const iv = data.slice(0, 12);
    const cipher = data.slice(12);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
    return new TextDecoder('utf-8', { fatal: true }).decode(plain);
  } catch (e) {
    if (e instanceof CryptoError) throw e;
    throw new CryptoError('Saved API key could not be decrypted (browser/salt changed?). Please re-enter this key in Settings.', 'DECRYPT_FAILED', e);
  }
}

export function maskKey(key) {
  if (!key || key.length < 8) return '••••••••';
  return key.slice(0, 4) + '••••••••' + key.slice(-4);
}
