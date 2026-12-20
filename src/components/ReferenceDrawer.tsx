import React, { useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Library,
  Search,
  X,
} from 'lucide-react';
import {
  safeHttpUrl,
  type BibliographicReference,
  type DictionaryResult,
  type LookupBundle,
} from '../services/referenceLookup';

type DrawerFilter = 'dictionaries' | 'synonyms' | 'references';

interface ReferenceDrawerProps {
  isOpen: boolean;
  isFocusMode: boolean;
  pendingTerm: string | null;
  bundle: LookupBundle | null;
  onActivatePending: () => void;
  onDismissPending: () => void;
  onSearchTerm: (term: string) => void;
  onClose: () => void;
  onCopyText: (text: string, label: string) => void;
}

const DictionaryColumn: React.FC<{
  title: string;
  subtitle: string;
  result: DictionaryResult;
  fallbackResult?: DictionaryResult;
  openLabel: string;
  onCopyText: (text: string, label: string) => void;
  onLookupWord: (word: string) => void;
}> = ({ title, subtitle, result, fallbackResult, openLabel, onCopyText, onLookupWord }) => {
  const safeMainUrl = safeHttpUrl(result.url);
  const safeSynUrl = safeHttpUrl(result.synUrl);

  const renderSenses = (dict: DictionaryResult) => (
    <div className="space-y-3">
      {dict.note && (
        <p className="text-xs italic text-[var(--ink-muted)]">{dict.note}</p>
      )}
      {dict.etymology && (
        <p className="text-xs italic text-[var(--ink-secondary)] leading-relaxed">
          {dict.etymology}
        </p>
      )}
      <ol className="space-y-2.5">
        {dict.senses.map((sense, index) => (
          <li key={`${dict.source}-${index}`} className="group flex items-start gap-2 text-sm leading-relaxed">
            <span className="mt-0.5 min-w-[18px] shrink-0 text-xs font-semibold text-[var(--accent)] tabular-nums">
              {sense.number ? `${sense.number}.` : '·'}
            </span>
            <div className="min-w-0 flex-1">
              {(sense.grammar || sense.domain) && (
                <span className="mr-1.5 text-xs italic text-[var(--ink-muted)]">
                  {[sense.grammar, sense.domain].filter(Boolean).join(' · ')}
                </span>
              )}
              <span className="text-[var(--ink)]">{sense.definition}</span>
              {sense.example && (
                <p className="mt-1 text-xs italic text-[var(--ink-secondary)]">
                  «{sense.example}»
                </p>
              )}
              {sense.note && (
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{sense.note}</p>
              )}
              {sense.synonyms && sense.synonyms.length > 0 && (
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Sinónimos:{' '}
                  {sense.synonyms.slice(0, 6).map((syn, sIdx) => (
                    <React.Fragment key={`${syn}-${sIdx}`}>
                      <button
                        type="button"
                        onClick={() => onLookupWord(syn)}
                        className="text-[var(--ink-secondary)] underline decoration-[var(--line-strong)] underline-offset-2 hover:text-[var(--accent)]"
                      >
                        {syn}
                      </button>
                      {sIdx < Math.min(sense.synonyms!.length, 6) - 1 ? ', ' : ''}
                    </React.Fragment>
                  ))}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                onCopyText(
                  `${dict.word} (${dict.source}): ${sense.definition}`,
                  'Definición copiada.'
                )
              }
              className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] opacity-0 transition-opacity hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] group-hover:opacity-100 focus:opacity-100"
              title="Copiar definición"
              aria-label="Copiar definición"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ol>
      {dict.attribution && (
        <p className="pt-1 text-[11px] text-[var(--ink-muted)]">{dict.attribution}</p>
      )}
    </div>
  );

  return (
    <div className="min-w-0 p-4 md:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-[var(--line)] pb-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--ink)]">{title}</h3>
          <p className="truncate text-[11px] text-[var(--ink-muted)]">{subtitle}</p>
        </div>
        {safeMainUrl && (
          <a
            href={safeMainUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
          >
            <span>{openLabel}</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {result.status === 'loading' && (
        <div className="space-y-2.5 py-2" aria-busy="true">
          <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--surface-muted)]" />
          <div className="h-3 w-full animate-pulse rounded bg-[var(--surface-muted)]" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-[var(--surface-muted)]" />
        </div>
      )}

      {result.status === 'ok' && renderSenses(result)}

      {(result.status === 'unavailable' || result.status === 'error' || result.status === 'not_found') && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            {result.status === 'not_found'
              ? `No se encontró una entrada exacta para «${result.word}» en ${title}.`
              : result.note || `No se pudo leer ${title} en este momento.`}
          </p>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {safeMainUrl && (
              <a
                href={safeMainUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
              >
                <span>Buscar «{result.word}» en {openLabel}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {safeSynUrl && (
              <a
                href={safeSynUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:underline"
              >
                <span>Ver sinónimos</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {fallbackResult && fallbackResult.status === 'ok' && (
            <div className="mt-3 border-t border-[var(--line)] pt-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Wikcionario en español (respaldo en vivo)
                </span>
                {safeHttpUrl(fallbackResult.url) && (
                  <a
                    href={safeHttpUrl(fallbackResult.url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)] hover:text-[var(--accent)]"
                  >
                    <span>Fuente</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              {renderSenses(fallbackResult)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function formatCitation(ref: BibliographicReference): string {
  const parts: string[] = [];
  if (ref.authors) parts.push(`${ref.authors}.`);
  if (ref.year) parts.push(`(${ref.year}).`);
  parts.push(`${ref.title}.`);
  if (ref.venue) parts.push(`${ref.venue}.`);
  parts.push(ref.url);
  return parts.join(' ');
}

export const ReferenceDrawer: React.FC<ReferenceDrawerProps> = ({
  isOpen,
  isFocusMode,
  pendingTerm,
  bundle,
  onActivatePending,
  onDismissPending,
  onSearchTerm,
  onClose,
  onCopyText,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<DrawerFilter>('dictionaries');
  const [queryDraft, setQueryDraft] = useState('');
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Track mobile virtual keyboard height so the "Información" button floats right above it
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const updateOffset = () => {
      const hiddenBottom = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardOffset(hiddenBottom > 80 ? hiddenBottom : 0);
    };
    updateOffset();
    vv.addEventListener('resize', updateOffset);
    vv.addEventListener('scroll', updateOffset);
    return () => {
      vv.removeEventListener('resize', updateOffset);
      vv.removeEventListener('scroll', updateOffset);
    };
  }, []);

  useEffect(() => {
    if (bundle?.term) {
      setQueryDraft(bundle.term);
    }
  }, [bundle?.term]);

  useEffect(() => {
    if (isOpen && !bundle) {
      inputRef.current?.focus();
    }
  }, [isOpen, bundle]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = queryDraft.trim();
    if (!cleaned) return;
    inputRef.current?.blur();
    onSearchTerm(cleaned);
  };

  // Floating "Información" button shown whenever a word or phrase is selected
  if (!isOpen && pendingTerm) {
    const useKeyboardOffset = keyboardOffset > 0;
    return (
      <div
        data-reference-drawer="true"
        style={useKeyboardOffset ? { bottom: `${keyboardOffset + 8}px` } : undefined}
        className={`fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-1 shadow-xl ${
          useKeyboardOffset
            ? ''
            : isFocusMode
            ? 'bottom-4'
            : 'bottom-16 md:bottom-5'
        }`}
      >
        <button
          type="button"
          onClick={onActivatePending}
          className="flex min-h-[38px] max-w-[270px] items-center gap-2 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)] transition-colors sm:max-w-[380px] whitespace-nowrap"
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          <span>Información</span>
          <span className="truncate font-normal opacity-90">«{pendingTerm}»</span>
        </button>
        <button
          type="button"
          onClick={onDismissPending}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
          title="Ocultar"
          aria-label="Ocultar botón Información"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!isOpen) return null;

  const currentTerm = bundle?.term || queryDraft;
  const links = bundle?.links;

  return (
    <section
      data-reference-drawer="true"
      aria-label="Consulta de diccionario y referencias"
      className={`fixed inset-x-0 z-40 flex flex-col border-t border-[var(--line-strong)] bg-[var(--surface)] shadow-[0_-8px_32px_rgba(0,0,0,0.12)] transition-[height] duration-200 ${
        isFocusMode ? 'bottom-0' : 'bottom-14 md:bottom-0'
      } ${expanded ? 'h-[78vh]' : 'h-[50vh] min-h-[320px] max-h-[540px]'}`}
    >
      {/* Header bar with search + simultaneous view tabs + expand/close */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2 md:px-5">
        <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 items-center gap-2 max-w-md">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <input
              ref={inputRef}
              type="text"
              value={queryDraft}
              onChange={(e) => setQueryDraft(e.target.value)}
              placeholder="Buscar palabra o frase..."
              className="h-9 w-full rounded-lg bg-[var(--surface-muted)] pl-8 pr-3 text-sm font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
            />
          </div>
          <button
            type="submit"
            className="h-9 shrink-0 rounded-lg bg-[var(--accent)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap"
          >
            Buscar
          </button>
        </form>

        <div className="flex items-center gap-1">
          <div className="hidden items-center gap-0.5 rounded-lg bg-[var(--surface-muted)] p-0.5 sm:flex">
            {(
              [
                { id: 'dictionaries', label: 'Diccionarios' },
                { id: 'synonyms', label: 'Sinónimos' },
                { id: 'references', label: 'Referencias' },
              ] as { id: DrawerFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            title={expanded ? 'Reducir panel' : 'Ampliar panel'}
            aria-label={expanded ? 'Reducir panel' : 'Ampliar panel'}
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            title="Cerrar panel (Esc)"
            aria-label="Cerrar panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile filter bar */}
      <div className="flex items-center gap-1 border-b border-[var(--line)] px-3 py-1.5 sm:hidden">
        {(
          [
            { id: 'dictionaries', label: 'Diccionarios' },
            { id: 'synonyms', label: 'Sinónimos' },
            { id: 'references', label: 'Referencias' },
          ] as { id: DrawerFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`flex-1 rounded-md py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              filter === tab.id
                ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Scrollable simultaneous content */}
      <div className="flex-1 overflow-y-auto bg-[var(--canvas)]/55">
        {!bundle ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <BookOpen className="h-7 w-7 text-[var(--ink-muted)]" />
            <p className="mt-3 text-sm font-medium text-[var(--ink)]">
              Selecciona cualquier palabra o frase y toca Información
            </p>
            <p className="mt-1 max-w-md text-xs text-[var(--ink-muted)]">
              O escríbela arriba para ver definiciones de RAE y Wikcionario (con enlace directo a Larousse), sinónimos y referencias bibliográficas.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-[1200px]">
            {/* 1. Simultaneous Side-by-Side Dual Dictionaries: RAE & Larousse */}
            {filter === 'dictionaries' && (
              <div className="grid grid-cols-1 divide-y divide-[var(--line)] md:grid-cols-2 md:divide-x md:divide-y-0">
                <DictionaryColumn
                  title="RAE"
                  subtitle="Diccionario de la lengua española · rae.es"
                  result={bundle.rae}
                  openLabel="rae.es"
                  onCopyText={onCopyText}
                  onLookupWord={onSearchTerm}
                />
                <DictionaryColumn
                  title="Larousse"
                  subtitle="Diccionario de lengua española · diccionarios.com"
                  result={bundle.larousse}
                  fallbackResult={bundle.wiktionary}
                  openLabel="diccionarios.com"
                  onCopyText={onCopyText}
                  onLookupWord={onSearchTerm}
                />
              </div>
            )}

            {/* 2. Synonyms & Antonyms */}
            {filter === 'synonyms' && (
              <div className="px-4 py-4 md:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookMarked className="h-4 w-4 text-[var(--accent)]" />
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      Sinónimos y antónimos
                    </h3>
                  </div>
                  {links && (
                    <a
                      href={links.larousseSynonyms}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent)] hover:underline"
                    >
                      <span>Ver más en diccionarios.com</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {bundle.rae.status === 'loading' && bundle.wiktionary.status === 'loading' ? (
                  <p className="mt-2.5 text-xs text-[var(--ink-muted)]">Buscando sinónimos…</p>
                ) : bundle.synonyms.length === 0 && bundle.antonyms.length === 0 ? (
                  <p className="mt-2.5 text-xs text-[var(--ink-muted)]">
                    No se encontraron sinónimos registrados para «{currentTerm}».
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {bundle.synonyms.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs text-[var(--ink-muted)]">
                          Sinónimos · toca cualquiera para consultarlo
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {bundle.synonyms.map((item) => (
                            <button
                              key={item.word}
                              type="button"
                              onClick={() => onSearchTerm(item.word)}
                              title={`Fuente: ${item.sources.join(', ')}`}
                              className="rounded-md bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--ink)] ring-1 ring-[var(--line)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:ring-[var(--accent)]/40 transition-colors"
                            >
                              {item.word}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {bundle.antonyms.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs text-[var(--ink-muted)]">Antónimos</p>
                        <div className="flex flex-wrap gap-1.5">
                          {bundle.antonyms.map((item) => (
                            <button
                              key={item.word}
                              type="button"
                              onClick={() => onSearchTerm(item.word)}
                              title={`Fuente: ${item.sources.join(', ')}`}
                              className="rounded-md bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--ink-secondary)] ring-1 ring-[var(--line)] hover:text-[var(--accent)] hover:ring-[var(--accent)]/40 transition-colors"
                            >
                              {item.word}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* 3. Reputable Bibliographic References */}
            {filter === 'references' && (
              <div className="px-4 py-4 md:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Library className="h-4 w-4 text-[var(--accent)]" />
                    <h3 className="text-sm font-semibold text-[var(--ink)]">
                      Referencias bibliográficas y fuentes académicas
                    </h3>
                  </div>
                </div>

                {/* Curated reputable reference portals */}
                {links && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    {[
                      { label: 'DPD (RAE)', href: links.dpd },
                      { label: 'FundéuRAE', href: links.fundeu },
                      { label: 'Dialnet', href: links.dialnet },
                      { label: 'Google Académico', href: links.scholar },
                      { label: 'SciELO', href: links.scielo },
                    ].map((source) => (
                      <a
                        key={source.label}
                        href={source.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        <span>{source.label}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}

                {bundle.referencesLoading ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="h-4 w-1/2 animate-pulse rounded bg-[var(--surface-muted)]" />
                    <div className="h-3 w-5/6 animate-pulse rounded bg-[var(--surface-muted)]" />
                  </div>
                ) : bundle.references.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--ink-muted)]">
                    No se obtuvieron referencias automáticas para «{currentTerm}». Puedes abrir las fuentes académicas de arriba directamente.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-[var(--line)]">
                    {bundle.references.map((ref) => {
                      const url = safeHttpUrl(ref.url);
                      if (!url) return null;
                      return (
                        <li key={ref.id} className="group flex items-start justify-between gap-3 py-2.5">
                          <div className="min-w-0 flex-1">
                            <a
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-start gap-1.5 text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)] hover:underline"
                            >
                              <span>{ref.title}</span>
                              <ExternalLink className="mt-1 h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                            </a>
                            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                              {[ref.sourceLabel, ref.authors, ref.venue, ref.year]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                            {ref.snippet && (
                              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                {ref.snippet}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onCopyText(formatCitation(ref), 'Cita bibliográfica copiada.')}
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                            title="Copiar cita bibliográfica"
                            aria-label="Copiar cita bibliográfica"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
