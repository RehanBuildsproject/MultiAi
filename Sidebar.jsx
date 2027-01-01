import React, { useState } from 'react';
import { Plus, MessageSquare, Settings, HelpCircle, Trash2, X } from 'lucide-react';

export default function Sidebar({
  chats,
  currentId,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onOpenSettings,
  onOpenGuide,
  collapsed,
  onToggle,
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  return (
    <aside
      className={`flex flex-col h-full bg-card border-r border-cardHover transition-all duration-200 shrink-0 ${
        collapsed ? 'w-0 overflow-hidden border-r-0' : 'w-64 max-w-[80vw]'
      }`}
      aria-hidden={collapsed}
    >
      <div className="flex items-center justify-between px-4 py-4 border-b border-cardHover min-w-[16rem]">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center font-bold text-sm shrink-0" aria-hidden="true">M</div>
          <span className="font-semibold tracking-tight">MultiAi</span>
        </div>
        <button onClick={onToggle} className="p-1.5 text-muted hover:text-text min-h-[36px] min-w-[36px]" aria-label="Close sidebar">
          <X size={18} />
        </button>
      </div>

      <div className="p-3 space-y-2 min-w-[16rem]">
        <button
          onClick={onNewChat}
          className="w-full flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium hover:bg-primary/90 transition min-h-[44px]"
        >
          <Plus size={16} /> New Chat
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2 min-w-[16rem]" aria-label="Chat history">
        <p className="px-2 py-1 text-xs text-muted uppercase tracking-wider">Chats</p>
        {chats.length === 0 && (
          <p className="px-2 py-4 text-sm text-muted text-center">No chats yet</p>
        )}
        {[...chats]
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
          .map((c) => (
            <div key={c.id}>
              <div
                className={`group flex items-center gap-2 rounded-lg px-2 py-2 cursor-pointer mb-0.5 min-h-[40px] ${
                  currentId === c.id ? 'bg-cardHover' : 'hover:bg-cardHover/60'
                }`}
                onClick={() => onSelectChat(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectChat(c.id); } }}
                aria-label={`Open chat: ${c.title || 'Untitled'}`}
              >
                <MessageSquare size={14} className="text-muted shrink-0" />
                <span className="flex-1 truncate text-sm">{c.title || 'Untitled'}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(c.id); }}
                  className="p-1.5 text-muted hover:text-text shrink-0 min-h-[32px] min-w-[32px] flex items-center justify-center"
                  aria-label={`Delete chat ${c.title || ''}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              {confirmDeleteId === c.id && (
                <div className="ml-6 mr-1 mb-2 rounded-lg border border-cardHover bg-background p-2 text-xs">
                  <p className="mb-2">Delete this chat permanently?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { onDeleteChat(c.id); setConfirmDeleteId(null); }}
                      className="rounded-md bg-red-600 px-2.5 py-1.5 text-white font-medium min-h-[36px]"
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-md bg-cardHover px-2.5 py-1.5 min-h-[36px]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
      </nav>

      <div className="border-t border-cardHover p-3 space-y-1 min-w-[16rem]">
        <button
          onClick={onOpenGuide}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-cardHover hover:text-text min-h-[44px]"
        >
          <HelpCircle size={16} /> How to Use / Guide
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted hover:bg-cardHover hover:text-text min-h-[44px]"
        >
          <Settings size={16} /> Settings &amp; Agents
        </button>
      </div>
    </aside>
  );
}
