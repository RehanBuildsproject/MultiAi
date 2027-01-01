/**
 * IndexedDB helpers via idb for chat history and large file chunks.
 * v2 adds: schema migration safety (indexes recreated if missing), atomic
 * chat+file deletion in one transaction, orphan-chunk cleanup utility,
 * getAll fallback when the updatedAt index is absent, private-mode guard.
 */
import { openDB } from 'idb';

const DB_NAME = 'MultiAiDB';
const DB_VERSION = 2;

let dbPromise = null;

export function isIndexedDBAvailable() {
  return typeof indexedDB !== 'undefined';
}

export async function getDB() {
  if (!isIndexedDBAvailable()) {
    throw new Error('IndexedDB is unavailable in this browser/context (private mode?). Chat history cannot be stored — please use a regular browser window.');
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        // chats store + updatedAt index (recreate index if missing on upgrade)
        if (!db.objectStoreNames.contains('chats')) {
          const store = db.createObjectStore('chats', { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt');
        } else if (oldVersion < 2) {
          const tx = db.transaction('chats');
          const store = tx.objectStore('chats');
          if (!store.indexNames.contains('updatedAt')) store.createIndex('updatedAt', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('files')) {
          const store = db.createObjectStore('files', { keyPath: 'id' });
          store.createIndex('chatId', 'chatId');
        } else if (oldVersion < 2) {
          const tx = db.transaction('files');
          const store = tx.objectStore('files');
          if (!store.indexNames.contains('chatId')) store.createIndex('chatId', 'chatId');
        }
        if (!db.objectStoreNames.contains('fileChunks')) {
          db.createObjectStore('fileChunks', { keyPath: 'id' });
        }
      },
      blocked() {
        // Another tab holds an older version open; surface via console only.
        console.warn('MultiAiDB upgrade blocked by another open tab.');
      },
    });
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
}

export async function saveChat(chat) {
  const db = await getDB();
  const now = Date.now();
  await db.put('chats', { ...chat, updatedAt: chat.updatedAt || now, savedAt: now });
}

export async function getAllChats() {
  const db = await getDB();
  try {
    const chats = await db.getAllFromIndex('chats', 'updatedAt');
    return chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    const chats = await db.getAll('chats');
    return chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }
}

export async function getChat(id) {
  const db = await getDB();
  return db.get('chats', id);
}

/** Delete a chat, its file metas and all their chunks in ONE transaction. */
export async function deleteChat(id) {
  const db = await getDB();
  const tx = db.transaction(['chats', 'files', 'fileChunks'], 'readwrite');
  const filesStore = tx.objectStore('files');
  let fileIds = [];
  try {
    const files = await filesStore.index('chatId').getAll(id);
    fileIds = files.map((f) => f.id);
  } catch {
    const all = await filesStore.getAll();
    fileIds = all.filter((f) => f.chatId === id).map((f) => f.id);
  }
  await tx.objectStore('chats').delete(id);
  for (const fid of fileIds) {
    await tx.objectStore('files').delete(fid);
    // Chunk ids are `${fileId}-${index}`; delete by prefix scan of keys we know:
    // chunk count is stored on the meta record.
    const meta = await tx.objectStore('files').get(fid);
    const count = meta?.chunks || 0;
    for (let i = 0; i < count; i++) {
      await tx.objectStore('fileChunks').delete(`${fid}-${i}`);
    }
  }
  await tx.done;
}

/** Remove chunk records whose file meta no longer exists. Returns count removed. */
export async function cleanupOrphanChunks() {
  const db = await getDB();
  const files = await db.getAll('files');
  const validPrefixes = new Set(files.map((f) => f.id));
  const chunkKeys = await db.getAllKeys('fileChunks');
  let removed = 0;
  for (const key of chunkKeys) {
    const idStr = String(key);
    const dash = idStr.lastIndexOf('-');
    const prefix = dash > 0 ? idStr.slice(0, dash) : idStr;
    if (!validPrefixes.has(prefix)) {
      await db.delete('fileChunks', key);
      removed++;
    }
  }
  return removed;
}

export async function saveFileMeta(meta) {
  const db = await getDB();
  await db.put('files', meta);
}

export async function deleteFile(id) {
  const db = await getDB();
  const meta = await db.get('files', id);
  const tx = db.transaction(['files', 'fileChunks'], 'readwrite');
  await tx.objectStore('files').delete(id);
  const count = meta?.chunks || 0;
  for (let i = 0; i < count; i++) await tx.objectStore('fileChunks').delete(`${id}-${i}`);
  await tx.done;
}

export async function saveFileChunk(chunkId, data) {
  const db = await getDB();
  await db.put('fileChunks', { id: chunkId, data });
}

export async function getFileChunk(chunkId) {
  const db = await getDB();
  const rec = await db.get('fileChunks', chunkId);
  if (!rec) throw new Error(`File chunk missing: ${chunkId}. The stored file may be corrupted or partially deleted.`);
  return rec.data;
}

export async function getFilesForChat(chatId) {
  const db = await getDB();
  try {
    return await db.getAllFromIndex('files', 'chatId', chatId);
  } catch {
    const all = await db.getAll('files');
    return all.filter((f) => f.chatId === chatId);
  }
}

export async function estimateStorage() {
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return { usage: est.usage || 0, quota: est.quota || 0 };
    }
  } catch { /* ignore */ }
  return { usage: 0, quota: 0 };
}
