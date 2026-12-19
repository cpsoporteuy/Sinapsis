import React, { useEffect, useState } from 'react';
import { PenLine, X } from 'lucide-react';
import type { AppSettings, Category } from '../types';

interface QuickNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  settings: AppSettings;
  onSave: (title: string, content: string, categoryId: string, openAfter: boolean) => void;
}

export const QuickNoteModal: React.FC<QuickNoteModalProps> = ({
  isOpen,
  onClose,
  categories,
  settings,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState(categories[1]?.id || categories[0]?.id || 'cat-none');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const submit = (openAfter: boolean) => {
    if (!title.trim() && !content.trim()) return;
    onSave(title.trim() || content.trim().slice(0, 48), content.trim(), categoryId, openAfter);
    setTitle('');
    setContent('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-16 backdrop-blur-[2px] md:items-center md:pt-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-note-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PenLine className="h-4 w-4 text-[var(--accent)]" />
            <h2 id="quick-note-title" className="text-sm font-semibold text-[var(--ink)]">
              Nota rápida
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título o idea breve..."
          autoFocus
          spellCheck={settings.spellCheck}
          lang={settings.spellLang}
          className="mt-4 w-full bg-transparent text-lg font-semibold text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70 focus:outline-none"
        />

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder="Escribe sin perder el hilo... (Ctrl + Enter para guardar)"
          spellCheck={settings.spellCheck}
          lang={settings.spellLang}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              submit(false);
            }
          }}
          className="mt-2 w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-secondary)] placeholder:text-[var(--ink-muted)]/70 focus:outline-none"
        />

        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[var(--line)] pt-3">
          {categories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--surface-muted)] text-[var(--ink)] ring-1 ring-[var(--line-strong)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]/60 hover:text-[var(--ink)]'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                <span>{cat.name}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={!title.trim() && !content.trim()}
            onClick={() => submit(true)}
            className="min-h-[38px] rounded-lg border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] disabled:opacity-45 whitespace-nowrap"
          >
            Guardar y abrir
          </button>
          <button
            type="button"
            disabled={!title.trim() && !content.trim()}
            onClick={() => submit(false)}
            className="min-h-[38px] rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45 whitespace-nowrap"
          >
            Guardar idea
          </button>
        </div>
      </div>
    </div>
  );
};
