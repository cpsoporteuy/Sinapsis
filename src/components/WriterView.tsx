import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Cloud,
  CloudUpload,
  ExternalLink,
  FileDown,
  Heading2,
  Link2,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pin,
  Plus,
  Quote,
  Search,
  SpellCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import type { AppSettings, Category, Note, NoteLink } from '../types';

interface WriterViewProps {
  notes: Note[];
  links: NoteLink[];
  categories: Category[];
  settings: AppSettings;
  activeNoteId: string | null;
  isFocusMode: boolean;
  isDriveConnected: boolean;
  onSelectNote: (id: string) => void;
  onCreateNote: (kind?: 'document' | 'idea', categoryId?: string) => void;
  onUpdateNote: (id: string, patch: Partial<Note>) => void;
  onDeleteNote: (note: Note) => void;
  onAddLink: (fromId: string, toId: string, label?: string) => void;
  onRemoveLink: (linkId: string) => void;
  onToggleFocus: () => void;
  onToggleSpellCheck: () => void;
  onExportWord: (note: Note) => void;
  onSyncNoteToDrive: (note: Note) => void;
  onOpenMap: () => void;
}

function formatRelativeDate(ts: number): string {
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Hace ${diffHrs} h`;
  return new Date(ts).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export const WriterView: React.FC<WriterViewProps> = ({
  notes,
  links,
  categories,
  settings,
  activeNoteId,
  isFocusMode,
  isDriveConnected,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onAddLink,
  onRemoveLink,
  onToggleFocus,
  onToggleSpellCheck,
  onExportWord,
  onSyncNoteToDrive,
  onOpenMap,
}) => {
  const [search, setSearch] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [mobileShowList, setMobileShowList] = useState(false);
  const [showLinkPicker, setShowLinkPicker] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filterCategoryId !== 'all' && n.categoryId !== filterCategoryId) return false;
        if (!q) return true;
        return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, search, filterCategoryId]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || filteredNotes[0] || null,
    [notes, activeNoteId, filteredNotes]
  );

  const relatedLinks = useMemo(() => {
    if (!activeNote) return [];
    return links
      .filter((l) => l.fromId === activeNote.id || l.toId === activeNote.id)
      .map((link) => {
        const otherId = link.fromId === activeNote.id ? link.toId : link.fromId;
        const other = notes.find((n) => n.id === otherId);
        return other ? { link, other } : null;
      })
      .filter((x): x is { link: NoteLink; other: Note } => Boolean(x));
  }, [activeNote, links, notes]);

  const linkableNotes = useMemo(() => {
    if (!activeNote) return [];
    const existingIds = new Set(relatedLinks.map((r) => r.other.id));
    existingIds.add(activeNote.id);
    return notes.filter((n) => !existingIds.has(n.id));
  }, [activeNote, notes, relatedLinks]);

  const fontClass =
    settings.font === 'lora'
      ? 'font-writing-lora'
      : settings.font === 'source'
      ? 'font-writing-source'
      : 'font-writing-sans';

  const sizeClass =
    settings.fontSize === 'sm'
      ? 'text-[15px] leading-[1.75]'
      : settings.fontSize === 'lg'
      ? 'text-[19px] leading-[1.82]'
      : 'text-[17px] leading-[1.8]';

  const insertPrefix = (prefix: string) => {
    if (!activeNote || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const value = activeNote.content;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const next = value.slice(0, lineStart) + prefix + value.slice(lineStart);
    onUpdateNote(activeNote.id, { content: next });
    setMenuOpen(false);
    requestAnimationFrame(() => {
      el.focus();
      const caret = start + prefix.length;
      el.setSelectionRange(caret, caret);
    });
  };

  const wordCount = activeNote ? countWords(activeNote.content) : 0;
  const activeCat = activeNote ? categoryMap.get(activeNote.categoryId) : undefined;
  const readMinutes = Math.max(1, Math.round(wordCount / 200));

  // Focus Mode: pure distraction-free writing canvas
  if (isFocusMode && activeNote) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-[var(--canvas)] transition-colors duration-200">
        <div className="flex items-center justify-between px-4 py-3 md:px-8">
          <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
            {activeCat && (
              <>
                <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: activeCat.color }} />
                <span>{activeCat.name}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{wordCount} palabras</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSpellCheck}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                settings.spellCheck
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <SpellCheck className="h-4 w-4" />
              <span className="hidden sm:inline">{settings.spellCheck ? 'Corrector activo' : 'Corrector'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFocus}
              className="flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
              title="Salir del modo foco (Esc)"
            >
              <Minimize2 className="h-4 w-4" />
              <span>Salir de foco</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-20 pt-6 md:px-12 md:pt-12">
          <div className="mx-auto max-w-[740px]">
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => onUpdateNote(activeNote.id, { title: e.target.value })}
              placeholder="Título..."
              spellCheck={settings.spellCheck}
              lang={settings.spellLang}
              className={`${fontClass} w-full bg-transparent text-3xl font-semibold tracking-tight text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none md:text-4xl`}
            />
            <textarea
              ref={textareaRef}
              value={activeNote.content}
              onChange={(e) => onUpdateNote(activeNote.id, { content: e.target.value })}
              placeholder="Escribe con calma..."
              spellCheck={settings.spellCheck}
              lang={settings.spellLang}
              autoFocus
              className={`${fontClass} ${sizeClass} mt-7 min-h-[66vh] w-full resize-none bg-transparent text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none`}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      {/* Left sidebar: Notes list */}
      <aside
        className={`${
          mobileShowList ? 'flex' : 'hidden'
        } md:flex w-full md:w-[290px] lg:w-[308px] shrink-0 flex-col border-r border-[var(--line)] bg-[var(--surface)]`}
      >
        <div className="flex items-center gap-2 border-b border-[var(--line)] p-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar notas..."
              className="h-9 w-full rounded-lg bg-[var(--surface-muted)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onCreateNote('document', filterCategoryId === 'all' ? undefined : filterCategoryId);
              setMobileShowList(false);
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors"
            title="Nuevo documento"
            aria-label="Nuevo documento"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--line)] px-3 py-2">
          <button
            type="button"
            onClick={() => setFilterCategoryId('all')}
            className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              filterCategoryId === 'all'
                ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilterCategoryId(cat.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                filterCategoryId === cat.id
                  ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {filteredNotes.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm text-[var(--ink-muted)]">No hay notas que coincidan.</p>
              <button
                type="button"
                onClick={() => {
                  onCreateNote('document', filterCategoryId === 'all' ? undefined : filterCategoryId);
                  setMobileShowList(false);
                }}
                className="mt-3 text-sm font-medium text-[var(--accent)] hover:underline"
              >
                Crear primera nota
              </button>
            </div>
          ) : (
            <ul className="space-y-1">
              {filteredNotes.map((note) => {
                const cat = categoryMap.get(note.categoryId);
                const isSelected = activeNote?.id === note.id;
                const snippet = note.content.replace(/^[#>*\-\s]+/gm, '').slice(0, 88).trim();
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectNote(note.id);
                        setMobileShowList(false);
                      }}
                      className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                          : 'hover:bg-[var(--surface-muted)]/60 text-[var(--ink)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[var(--ink)]">
                          {note.title || 'Sin título'}
                        </span>
                        {note.pinned && <Pin className="mt-0.5 h-3 w-3 shrink-0 text-[var(--ink-muted)]" />}
                      </div>
                      {snippet && (
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {snippet}
                        </p>
                      )}
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)]">
                        {cat && (
                          <>
                            <span
                              className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <span className="truncate">{cat.name}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="whitespace-nowrap">{formatRelativeDate(note.updatedAt)}</span>
                        {note.driveFileId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="whitespace-nowrap text-[var(--accent)]">Drive</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Right pane: Calm writing studio with uncluttered title-first header */}
      <section
        className={`${
          mobileShowList ? 'hidden md:flex' : 'flex'
        } min-w-0 flex-1 flex-col bg-[var(--canvas)]`}
      >
        {!activeNote ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <p className="text-base font-medium text-[var(--ink)]">Empieza a escribir tu próxima idea</p>
            <p className="mt-1.5 max-w-sm text-sm text-[var(--ink-muted)]">
              Crea un documento limpio, organízalo por color y relaciónalo en tu mapa mental cuando quieras.
            </p>
            <button
              type="button"
              onClick={() => onCreateNote('document')}
              className="mt-5 flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--accent-hover)] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo documento</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-5 pb-28 pt-4 md:px-10 md:pt-7">
            <div className="mx-auto max-w-[780px]">
              {/* Title row: Full generous width with compact right-aligned Focus + Options menu */}
              <div className="flex items-start gap-2">
                <button
                  type="button"
                  onClick={() => setMobileShowList(true)}
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] md:hidden"
                  aria-label="Ver lista de notas"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => onUpdateNote(activeNote.id, { title: e.target.value })}
                  placeholder="Título del documento..."
                  spellCheck={settings.spellCheck}
                  lang={settings.spellLang}
                  className={`${fontClass} min-w-0 flex-1 bg-transparent text-[26px] font-semibold leading-tight tracking-tight text-[var(--ink)] placeholder:text-[var(--ink-muted)]/55 focus:outline-none md:text-[36px]`}
                />

                <div className="flex shrink-0 items-center gap-1 pt-0.5 md:pt-1.5">
                  <button
                    type="button"
                    onClick={onToggleFocus}
                    className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
                    title="Modo foco sin distracciones"
                  >
                    <Maximize2 className="h-4 w-4" />
                    <span className="hidden sm:inline">Foco</span>
                  </button>

                  {/* Compact options menu housing formatting, spellcheck, Word, Drive, pin, delete */}
                  <div className="relative" ref={menuRef}>
                    <button
                      type="button"
                      onClick={() => setMenuOpen((v) => !v)}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                        menuOpen
                          ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                      }`}
                      title="Herramientas y opciones"
                      aria-label="Herramientas y opciones"
                      aria-expanded={menuOpen}
                    >
                      <MoreHorizontal className="h-5 w-5" />
                    </button>

                    {menuOpen && (
                      <div className="absolute right-0 top-11 z-30 w-60 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-xl">
                        {/* Inline format shortcuts */}
                        <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium text-[var(--ink-muted)]">
                          Insertar formato
                        </div>
                        <div className="grid grid-cols-3 gap-1 px-1.5 pb-1.5">
                          <button
                            type="button"
                            onClick={() => insertPrefix('# ')}
                            className="flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                          >
                            <Heading2 className="h-4 w-4" />
                            <span>Título</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => insertPrefix('- ')}
                            className="flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                          >
                            <List className="h-4 w-4" />
                            <span>Lista</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => insertPrefix('> ')}
                            className="flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                          >
                            <Quote className="h-4 w-4" />
                            <span>Cita</span>
                          </button>
                        </div>

                        <div className="my-1 border-t border-[var(--line)]" />

                        <button
                          type="button"
                          onClick={() => {
                            onToggleSpellCheck();
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <SpellCheck className="h-4 w-4" />
                            <span>Corrector ortográfico</span>
                          </span>
                          <span className={settings.spellCheck ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}>
                            {settings.spellCheck ? 'Sí' : 'No'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onUpdateNote(activeNote.id, { pinned: !activeNote.pinned });
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        >
                          <Pin className="h-4 w-4" />
                          <span>{activeNote.pinned ? 'Desfijar nota' : 'Fijar arriba'}</span>
                        </button>

                        <div className="my-1 border-t border-[var(--line)]" />

                        <button
                          type="button"
                          onClick={() => {
                            onExportWord(activeNote);
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        >
                          <FileDown className="h-4 w-4" />
                          <span>Exportar a Word (.docx)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onSyncNoteToDrive(activeNote);
                            setMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        >
                          {activeNote.syncState === 'syncing' ? (
                            <CloudUpload className="h-4 w-4 text-[var(--accent)]" />
                          ) : (
                            <Cloud className={`h-4 w-4 ${activeNote.driveFileId ? 'text-[var(--accent)]' : ''}`} />
                          )}
                          <span>
                            {!isDriveConnected
                              ? 'Conectar Google Drive'
                              : activeNote.driveFileId
                              ? 'Actualizar en Google Drive'
                              : 'Guardar en Google Drive'}
                          </span>
                        </button>

                        <div className="my-1 border-t border-[var(--line)]" />

                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            onDeleteNote(activeNote);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Eliminar nota</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quiet metadata line directly under title with inline category color selector */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[var(--line)] pb-4 text-xs text-[var(--ink-muted)] tabular-nums">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink)]">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: activeCat?.color || '#64748B' }}
                  />
                  <select
                    value={activeNote.categoryId}
                    onChange={(e) => onUpdateNote(activeNote.id, { categoryId: e.target.value })}
                    aria-label="Categoría de la nota"
                    className="cursor-pointer bg-transparent pr-0.5 text-xs font-medium focus:outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id} className="bg-[var(--surface)] text-[var(--ink)]">
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <span aria-hidden="true">·</span>
                <span>{formatRelativeDate(activeNote.updatedAt)}</span>

                {settings.showWordCount && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{wordCount} palabras</span>
                    <span aria-hidden="true">·</span>
                    <span>{readMinutes} min lectura</span>
                  </>
                )}

                {activeNote.driveWebUrl && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={activeNote.driveWebUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"
                    >
                      <span>Google Docs</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
              </div>

              {/* Writing prose area */}
              <textarea
                ref={textareaRef}
                value={activeNote.content}
                onChange={(e) => onUpdateNote(activeNote.id, { content: e.target.value })}
                placeholder="Empieza a escribir sin interrupciones..."
                spellCheck={settings.spellCheck}
                lang={settings.spellLang}
                className={`${fontClass} ${sizeClass} mt-6 min-h-[50vh] w-full resize-none bg-transparent text-[var(--ink)] placeholder:text-[var(--ink-muted)]/55 focus:outline-none`}
              />

              {/* Connected Ideas (Sinapsis) section */}
              <div className="mt-10 border-t border-[var(--line)] pt-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Ideas relacionadas ({relatedLinks.length})
                  </h3>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowLinkPicker((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Relacionar</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenMap}
                      className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    >
                      Ver en mapa
                    </button>
                  </div>
                </div>

                {showLinkPicker && (
                  <div className="mt-3 rounded-lg border border-[var(--line)] bg-[var(--surface)] p-2">
                    {linkableNotes.length === 0 ? (
                      <p className="px-2 py-2 text-xs text-[var(--ink-muted)]">
                        No hay otras notas disponibles para vincular.
                      </p>
                    ) : (
                      <div className="max-h-40 space-y-1 overflow-y-auto">
                        {linkableNotes.map((candidate) => {
                          const cCat = categoryMap.get(candidate.categoryId);
                          return (
                            <button
                              key={candidate.id}
                              type="button"
                              onClick={() => {
                                onAddLink(activeNote.id, candidate.id);
                                setShowLinkPicker(false);
                              }}
                              className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs hover:bg-[var(--surface-muted)] transition-colors"
                            >
                              <span className="flex items-center gap-2 truncate text-[var(--ink)]">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: cCat?.color || '#64748B' }}
                                />
                                <span className="truncate">{candidate.title || 'Sin título'}</span>
                              </span>
                              <span className="ml-2 shrink-0 text-[var(--ink-muted)]">
                                {candidate.kind === 'idea' ? 'Idea' : 'Documento'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {relatedLinks.length > 0 && (
                  <div className="mt-3 divide-y divide-[var(--line)]">
                    {relatedLinks.map(({ link, other }) => {
                      const oCat = categoryMap.get(other.categoryId);
                      return (
                        <div key={link.id} className="flex items-center justify-between gap-2 py-2.5">
                          <button
                            type="button"
                            onClick={() => onSelectNote(other.id)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:text-[var(--accent)] transition-colors"
                          >
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: oCat?.color || '#64748B' }}
                            />
                            <span className="truncate text-sm font-medium text-[var(--ink)]">
                              {other.title || 'Sin título'}
                            </span>
                            {link.label && (
                              <span className="hidden text-xs text-[var(--ink-muted)] sm:inline">
                                · {link.label}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveLink(link.id)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-rose-600 transition-colors"
                            title="Quitar relación"
                            aria-label="Quitar relación"
                          >
                            <Unlink className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
