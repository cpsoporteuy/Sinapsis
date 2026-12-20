import React, { useMemo, useState } from 'react';
import {
  FileText,
  Link2,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { AppSettings, Category, Note, NoteLink } from '../types';

interface QuickIdeasViewProps {
  notes: Note[];
  links: NoteLink[];
  categories: Category[];
  settings: AppSettings;
  onCaptureIdea: (title: string, content: string, categoryId: string) => void;
  onUpdateNote: (id: string, patch: Partial<Note>) => void;
  onOpenNote: (id: string) => void;
  onDeleteNote: (note: Note) => void;
  onAddLink: (fromId: string, toId: string, label?: string) => void;
}

export const QuickIdeasView: React.FC<QuickIdeasViewProps> = ({
  notes,
  links,
  categories,
  settings,
  onCaptureIdea,
  onUpdateNote,
  onOpenNote,
  onDeleteNote,
  onAddLink,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState(categories[1]?.id || categories[0]?.id || 'cat-none');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [linkingFromId, setLinkingFromId] = useState<string | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const ideas = useMemo(() => {
    return notes
      .filter((n) => n.kind === 'idea')
      .filter((n) => filterCategoryId === 'all' || n.categoryId === filterCategoryId)
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, filterCategoryId]);

  const linkCountById = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of links) {
      counts.set(l.fromId, (counts.get(l.fromId) || 0) + 1);
      counts.set(l.toId, (counts.get(l.toId) || 0) + 1);
    }
    return counts;
  }, [links]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;
    onCaptureIdea(
      title.trim() || content.trim().slice(0, 48),
      content.trim(),
      categoryId
    );
    setTitle('');
    setContent('');
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-24 pt-6 md:px-10 md:pt-8">
      <div className="mx-auto max-w-[960px]">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">Ideas rápidas</h1>

        {/* Fast capture composer */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 md:p-5"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="¿Qué idea acaba de surgir?"
            spellCheck={settings.spellCheck}
            lang={settings.spellLang}
            className="w-full bg-transparent text-base font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            placeholder="Agrega un breve detalle si lo necesitas..."
            spellCheck={settings.spellCheck}
            lang={settings.spellLang}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                handleSubmit(e);
              }
            }}
            className="mt-2 w-full resize-none bg-transparent text-sm leading-relaxed text-[var(--ink-secondary)] placeholder:text-[var(--ink-muted)]/80 focus:outline-none"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => {
                const active = categoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--surface-muted)] text-[var(--ink)] ring-1 ring-[var(--line-strong)]'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]/60 hover:text-[var(--ink)]'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="submit"
              disabled={!title.trim() && !content.trim()}
              className="ml-auto flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Guardar idea</span>
            </button>
          </div>
        </form>

        {/* Link mode notice */}
        {linkingFromId && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-medium text-[var(--accent)]">
            <span>Selecciona otra idea para crear una conexión sináptica.</span>
            <button
              type="button"
              onClick={() => setLinkingFromId(null)}
              className="underline hover:opacity-80 whitespace-nowrap"
            >
              Cancelar
            </button>
          </div>
        )}

        {/* Filter bar */}
        <div className="mt-8 flex items-center gap-1.5 overflow-x-auto border-b border-[var(--line)] pb-3">
          <button
            type="button"
            onClick={() => setFilterCategoryId('all')}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filterCategoryId === 'all'
                ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Todas ({notes.filter((n) => n.kind === 'idea').length})
          </button>
          {categories.map((cat) => {
            const count = notes.filter((n) => n.kind === 'idea' && n.categoryId === cat.id).length;
            if (count === 0) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCategoryId(cat.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterCategoryId === cat.id
                    ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                <span>{cat.name} ({count})</span>
              </button>
            );
          })}
        </div>

        {/* Ideas grid */}
        {ideas.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[var(--ink-muted)]">Aún no hay ideas rápidas en esta categoría.</p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ideas.map((idea) => {
              const cat = categoryMap.get(idea.categoryId);
              const linkCount = linkCountById.get(idea.id) || 0;
              const isLinkSource = linkingFromId === idea.id;

              return (
                <article
                  key={idea.id}
                  onClick={() => {
                    if (linkingFromId && linkingFromId !== idea.id) {
                      onAddLink(linkingFromId, idea.id);
                      setLinkingFromId(null);
                    }
                  }}
                  className={`flex flex-col rounded-xl border bg-[var(--surface)] p-4 transition-colors ${
                    isLinkSource
                      ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
                      : linkingFromId
                      ? 'cursor-pointer border-[var(--line)] hover:border-[var(--accent)]'
                      : 'border-[var(--line)] hover:border-[var(--line-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      onClick={(e) => {
                        if (linkingFromId) return;
                        e.stopPropagation();
                        onOpenNote(idea.id);
                      }}
                      className="cursor-pointer text-[15px] font-semibold leading-snug text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                    >
                      {idea.title || 'Idea sin título'}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateNote(idea.id, { pinned: !idea.pinned });
                      }}
                      className={`shrink-0 rounded-md p-1 transition-colors ${
                        idea.pinned
                          ? 'text-[var(--accent)]'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                      title={idea.pinned ? 'Desfijar' : 'Fijar'}
                      aria-label={idea.pinned ? 'Desfijar' : 'Fijar'}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {idea.content && (
                    <p className="mt-2 line-clamp-4 flex-1 text-sm leading-relaxed text-[var(--ink-secondary)]">
                      {idea.content}
                    </p>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
                    <div className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: cat?.color || '#64748B' }}
                      />
                      <span className="truncate">{cat?.name || 'General'}</span>
                      {linkCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap tabular-nums">
                            {linkCount} {linkCount === 1 ? 'conexión' : 'conexiones'}
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLinkingFromId(isLinkSource ? null : idea.id);
                        }}
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                          isLinkSource
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                        }`}
                        title="Relacionar con otra idea"
                        aria-label="Relacionar con otra idea"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateNote(idea.id, { kind: 'document' });
                          onOpenNote(idea.id);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors"
                        title="Expandir a documento"
                        aria-label="Expandir a documento"
                      >
                        <FileText className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNote(idea);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-600 transition-colors"
                        title="Eliminar idea"
                        aria-label="Eliminar idea"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
