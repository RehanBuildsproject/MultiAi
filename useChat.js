import { useState, useEffect, useCallback, useRef } from 'react';
import { saveChat, getAllChats, getChat, deleteChat as dbDeleteChat } from './db';
import { makeId } from './useAgents';

const MAX_MESSAGES_PER_CHAT = 500;

export function useChat() {
  const [chats, setChats] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const saveTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await getAllChats();
        if (cancelled) return;
        setChats(all);
        if (all.length > 0) {
          currentIdRef.current = all[0].id;
          setCurrentId(all[0].id);
          setMessages(all[0].messages || []);
        }
      } catch (e) {
        console.error('Failed to load chats', e);
        if (!cancelled) setError('Chat history could not be loaded (IndexedDB unavailable?): ' + (e?.message || String(e)));
      }
    })();
    return () => { cancelled = true; clearTimeout(saveTimerRef.current); };
  }, []);

  const persistCurrent = useCallback((nextMessages) => {
    const id = currentIdRef.current;
    if (!id) return;
    const trimmed = nextMessages.slice(-MAX_MESSAGES_PER_CHAT);
    const title = trimmed.find((m) => m.role === 'user')?.content?.slice(0, 40) || 'Chat';
    const payload = { id, title, messages: trimmed, updatedAt: Date.now() };
    // Debounce writes under rapid streaming updates
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveChat(payload).catch((e) => console.error('saveChat failed', e));
      setChats((prev) => {
        const rest = prev.filter((c) => c.id !== id);
        return [{ ...payload }, ...rest];
      });
    }, 150);
  }, []);

  const createChat = useCallback(async (title = 'New Chat') => {
    const id = makeId('chat');
    const chat = { id, title: String(title).slice(0, 80), messages: [], createdAt: Date.now(), updatedAt: Date.now() };
    try { await saveChat(chat); } catch (e) { console.error('createChat save failed', e); }
    setChats((prev) => [chat, ...prev]);
    currentIdRef.current = id;
    setCurrentId(id);
    setMessages([]);
    return id;
  }, []);

  const selectChat = useCallback(async (id) => {
    try {
      const chat = await getChat(id);
      if (chat) {
        currentIdRef.current = id;
        setCurrentId(id);
        setMessages(chat.messages || []);
      }
    } catch (e) {
      console.error('selectChat failed', e);
      setError('Could not open that chat: ' + (e?.message || String(e)));
    }
  }, []);

  const appendMessage = useCallback(async (msg) => {
    const withId = { ...msg, id: msg.id || makeId('msg'), ts: msg.ts || Date.now() };
    setMessages((prev) => {
      const next = [...prev, withId].slice(-MAX_MESSAGES_PER_CHAT);
      persistCurrent(next);
      return next;
    });
    return withId;
  }, [persistCurrent]);

  const updateLastAssistant = useCallback(async (patch) => {
    setMessages((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i >= 0; i--) {
        if (next[i].role === 'assistant') { next[i] = { ...next[i], ...patch }; break; }
      }
      persistCurrent(next);
      return next;
    });
  }, [persistCurrent]);

  const removeChat = useCallback(async (id) => {
    try { await dbDeleteChat(id); } catch (e) { console.error('deleteChat failed', e); }
    setChats((prev) => prev.filter((c) => c.id !== id));
    if (currentIdRef.current === id) {
      currentIdRef.current = null;
      setCurrentId(null);
      setMessages([]);
    }
  }, []);

  return {
    chats,
    currentId,
    messages,
    loading,
    setLoading,
    error,
    createChat,
    selectChat,
    appendMessage,
    updateLastAssistant,
    removeChat,
    setMessages,
  };
}
