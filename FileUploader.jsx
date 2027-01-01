import React, { useRef, useEffect, useCallback } from 'react';
import { Plus, File, X } from 'lucide-react';
import { saveFileMeta, saveFileChunk, deleteFile } from './db';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB per file — honest browser limit
const MAX_TOTAL_BYTES = 100 * 1024 * 1024; // 100 MB total per chat session
const CHUNK_SIZE = 512 * 1024; // 512 KB
const TEXT_EXCERPT_LIMIT = 8000; // chars of text files added to prompt

export function readTextExcerpt(fileRecord) {
  return fileRecord?.textExcerpt || '';
}

export default function FileUploader({ chatId, files, setFiles, onError }) {
  const inputRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const handleFiles = useCallback(async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const room = Math.max(0, MAX_FILES - (files?.length || 0));
    const accepted = incoming.slice(0, room);
    if (incoming.length > room) onError?.(`Only ${MAX_FILES} files allowed at a time — extra files were skipped.`);

    let totalSize = (files || []).reduce((s, f) => s + (f.size || 0), 0);

    for (const file of accepted) {
      if (file.size > MAX_FILE_BYTES) {
        onError?.(`"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB — max ${MAX_FILE_BYTES / 1024 / 1024} MB per file.`);
        continue;
      }
      if (totalSize + file.size > MAX_TOTAL_BYTES) {
        onError?.('Total attachment size would exceed 100 MB — file skipped.');
        continue;
      }
      totalSize += file.size;

      const id = `file-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
      const meta = {
        id,
        chatId: chatId || 'temp',
        name: String(file.name).slice(0, 120),
        size: file.size,
        type: file.type || 'application/octet-stream',
        chunks: Math.max(1, Math.ceil(file.size / CHUNK_SIZE)),
        addedAt: Date.now(),
      };

      setFiles((prev) => [...prev, { ...meta, progress: 0, ready: false }]);

      try {
        // Chunked write with progress; text excerpt for prompt context
        let textExcerpt = '';
        if (/^text\//.test(file.type) || /\.(md|txt|csv|json|log)$/i.test(file.name)) {
          try {
            const text = await file.slice(0, TEXT_EXCERPT_LIMIT * 4).text();
            textExcerpt = text.slice(0, TEXT_EXCERPT_LIMIT);
          } catch { /* binary masquerading as text — ignore */ }
        }

        let offset = 0;
        let chunkIndex = 0;
        while (offset < file.size || (file.size === 0 && chunkIndex === 0)) {
          const slice = file.slice(offset, offset + CHUNK_SIZE);
          const buffer = await slice.arrayBuffer();
          await saveFileChunk(`${id}-${chunkIndex}`, buffer);
          offset += CHUNK_SIZE;
          chunkIndex++;
          const pct = file.size === 0 ? 100 : Math.min(100, Math.round((offset / file.size) * 100));
          if (mountedRef.current) {
            setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, progress: pct } : f)));
          }
        }
        await saveFileMeta({ ...meta, textExcerpt });
        if (mountedRef.current) {
          setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, progress: 100, ready: true, textExcerpt } : f)));
        }
      } catch (e) {
        console.error('File chunk write failed', e);
        onError?.(`Could not store "${file.name}" (storage full or blocked): ${e?.message || e}`);
        if (mountedRef.current) setFiles((prev) => prev.filter((f) => f.id !== id));
        try { await deleteFile(id); } catch { /* best effort */ }
      }
    }
  }, [files, chatId, setFiles, onError]);

  const removeFile = useCallback(async (id) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
    try { await deleteFile(id); } catch { /* already gone */ }
  }, [setFiles]);

  const formatSize = (bytes) => {
    const b = Number(bytes) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1024 * 1024 * 1024) return (b / (1024 * 1024)).toFixed(1) + ' MB';
    return (b / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        aria-label="Attach files"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="p-2 rounded-lg text-muted hover:text-text hover:bg-cardHover transition min-h-[40px] min-w-[40px]"
        title="Attach files (max 10, 25 MB each). Text files add a short excerpt to the prompt; files are stored locally only."
        aria-label="Attach files"
      >
        <Plus size={18} />
      </button>

      {files.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((f) => (
            <div key={f.id} className="flex items-center gap-2 rounded-lg bg-cardHover px-2.5 py-1.5 text-xs max-w-full">
              <File size={12} className="text-muted shrink-0" />
              <span className="max-w-[140px] truncate" title={f.name}>{f.name}</span>
              <span className="text-muted shrink-0">{formatSize(f.size)}</span>
              {f.progress < 100 && (
                <div className="w-12 h-1 rounded-full bg-background overflow-hidden shrink-0" role="progressbar" aria-valuenow={f.progress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="h-full bg-primary transition-all" style={{ width: `${f.progress}%` }} />
                </div>
              )}
              <button onClick={() => removeFile(f.id)} className="text-muted hover:text-text shrink-0 p-0.5" aria-label={`Remove ${f.name}`}>
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
