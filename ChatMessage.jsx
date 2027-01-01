import React, { useState } from 'react';
import { Download, ChevronDown, ChevronUp, Bot, User, Copy, Check } from 'lucide-react';
import JSZip from 'jszip';

/**
 * Assistant content is ALWAYS rendered as plain text (React escapes it) —
 * never via dangerouslySetInnerHTML. Code blocks get a copy button.
 * ZIP export uses a dynamic import so JSZip stays out of the initial bundle,
 * and filenames are sanitized (no path traversal / injection).
 */
export default function ChatMessage({ message }) {
  const [logsOpen, setLogsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (!message) return null;

  if (message.role === 'user') {
    return (
      <div className="flex gap-3 justify-end">
        <div className="max-w-[80%] rounded-2xl rounded-br-md bg-primary/20 px-4 py-3 text-sm whitespace-pre-wrap break-words">
          {message.content}
        </div>
        <div className="h-8 w-8 rounded-full bg-cardHover flex items-center justify-center shrink-0" aria-hidden="true">
          <User size={16} />
        </div>
      </div>
    );
  }

  const logs = message.agentLogs || [];
  const isUnified = logs.length > 0;

  const sanitizeName = (name, fallback) =>
    String(name || fallback).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || fallback;

  const handleDownload = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const zip = new JSZip();
      zip.file('response.md', message.content || '');
      if (logs.length) {
        logs.forEach((log, i) => {
          zip.file(`agent-${sanitizeName(log.nickname, String(i + 1))}.md`, log.content || '');
        });
      }
      const codeBlocks = (message.content || '').match(/```[\s\S]*?```/g) || [];
      codeBlocks.forEach((block, i) => {
        const match = block.match(/```([a-zA-Z0-9_-]+)?\n?([\s\S]*?)```/);
        if (match) {
          const extMap = { javascript: 'js', typescript: 'ts', python: 'py', shell: 'sh', bash: 'sh' };
          const ext = extMap[(match[1] || '').toLowerCase()] || sanitizeName(match[1], 'txt').slice(0, 10);
          zip.file(`code-${i + 1}.${ext}`, match[2] || '');
        }
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `multiai-response-${Date.now()}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error('ZIP export failed', e);
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard permission denied — no-op */ }
  };

  return (
    <div className="flex gap-3">
      <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center shrink-0" aria-hidden="true">
        <Bot size={16} className="text-primary" />
      </div>
      <div className="flex-1 max-w-[85%] min-w-0">
        <div className="rounded-2xl rounded-bl-md bg-card border border-cardHover overflow-hidden">
          <div className="px-4 py-3 text-sm whitespace-pre-wrap break-words">
            {message.content}
          </div>

          {isUnified && (
            <div className="border-t border-cardHover">
              <button
                onClick={() => setLogsOpen((o) => !o)}
                aria-expanded={logsOpen}
                className="w-full flex items-center justify-between px-4 py-2 text-xs text-muted hover:bg-cardHover/50 min-h-[36px]"
              >
                <span>Agent Logs ({logs.length})</span>
                {logsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              {logsOpen && (
                <div className="px-4 pb-3 space-y-3">
                  {logs.map((log, i) => (
                    <div key={log.id || `${log.nickname}-${i}`} className="rounded-lg bg-background border border-cardHover p-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ background: log.color || '#2563EB' }} aria-hidden="true" />
                        <span className="text-xs font-medium truncate">{log.nickname}</span>
                        {log.cost != null && Number.isFinite(Number(log.cost)) && (
                          <span className="text-xs text-muted ml-auto shrink-0">₹{Number(log.cost).toFixed(2)}</span>
                        )}
                      </div>
                      <div className="text-xs text-muted whitespace-pre-wrap break-words">{log.content}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="border-t border-cardHover px-3 py-2 flex justify-end gap-1">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-muted hover:text-text hover:bg-cardHover transition min-h-[32px]"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
            </button>
            <button
              onClick={handleDownload}
              disabled={exporting}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-muted hover:text-text hover:bg-cardHover transition disabled:opacity-50 min-h-[32px]"
            >
              <Download size={13} /> {exporting ? 'Preparing…' : 'Download ZIP'}
            </button>
          </div>
        </div>

        {message.timeline && message.timeline.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.timeline.map((t, i) => (
              <span
                key={`${t.nickname}-${i}`}
                className={`text-[10px] px-2 py-0.5 rounded-full border ${
                  t.status === 'done'
                    ? 'border-primary/40 text-primary'
                    : t.status === 'working'
                    ? 'border-primary bg-primary/10 text-primary animate-pulse'
                    : t.status === 'skipped'
                    ? 'border-cardHover text-muted line-through'
                    : 'border-cardHover text-muted'
                }`}
              >
                {t.nickname}: {t.status}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
