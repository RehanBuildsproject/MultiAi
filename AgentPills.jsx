import React from 'react';

export default function AgentPills({ agents, onToggle }) {
  if (!agents?.length) {
    return (
      <div className="text-xs text-muted px-1 py-1">
        No agents yet — open Settings to add some.
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Toggle agents">
      {agents.map((a) => (
        <button
          key={a.id}
          onClick={() => onToggle(a.id)}
          aria-pressed={!!a.active}
          aria-label={`${a.nickname} ${a.active ? 'active' : 'inactive'} — click to toggle`}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition shrink-0 min-h-[36px] ${
            a.active
              ? 'border-primary bg-primary/20 text-text'
              : 'border-cardHover bg-card text-muted'
          }`}
          title={`${a.nickname} (${a.provider} · ${a.model})${a.role ? ' — ' + a.role.slice(0, 80) : ''}`}
        >
          <span className={`h-2 w-2 rounded-full shrink-0 ${a.active ? 'bg-primary' : 'bg-muted'}`} aria-hidden="true" />
          <span className="max-w-[120px] truncate">{a.nickname}</span>
          <span className="text-muted font-normal hidden sm:inline max-w-[100px] truncate">
            ({a.role?.split(' ').slice(0, 2).join(' ') || a.provider})
          </span>
        </button>
      ))}
    </div>
  );
}
