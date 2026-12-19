import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FolderKanban,
  LayoutGrid,
  Link2,
  Maximize,
  Plus,
  Trash2,
  ZoomIn,
  ZoomOut,
  ExternalLink,
} from 'lucide-react';
import type { Category, Note, NoteLink } from '../types';

interface BrainstormMapViewProps {
  projectName: string;
  notes: Note[];
  links: NoteLink[];
  categories: Category[];
  onMoveNote: (id: string, x: number, y: number) => void;
  onAddLink: (fromId: string, toId: string, label?: string) => void;
  onUpdateLinkLabel: (linkId: string, label: string) => void;
  onRemoveLink: (linkId: string) => void;
  onQuickCreateNode: (title: string, categoryId: string, x: number, y: number) => void;
  onOpenNote: (id: string) => void;
  onAutoLayout: () => void;
  onOpenProjects: () => void;
  onSaveMapFile: () => void;
}

const NODE_W = 216;
const NODE_H = 88;

export const BrainstormMapView: React.FC<BrainstormMapViewProps> = ({
  projectName,
  notes,
  links,
  categories,
  onMoveNote,
  onAddLink,
  onUpdateLinkLabel,
  onRemoveLink,
  onQuickCreateNode,
  onOpenNote,
  onAutoLayout,
  onOpenProjects,
  onSaveMapFile,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState({ x: 40, y: 30 });
  const [zoom, setZoom] = useState(1);
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [connectMode, setConnectMode] = useState(false);
  const [linkSourceId, setLinkSourceId] = useState<string | null>(null);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number } | null>(null);
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [linkLabelDraft, setLinkLabelDraft] = useState('');
  const [showAddNode, setShowAddNode] = useState(false);
  const [newNodeTitle, setNewNodeTitle] = useState('');
  const [newNodeCategoryId, setNewNodeCategoryId] = useState(categories[1]?.id || categories[0]?.id || 'cat-none');

  const dragRef = useRef<{
    type: 'node' | 'pan';
    noteId?: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const visibleNotes = useMemo(() => {
    if (filterCategoryId === 'all') return notes;
    return notes.filter((n) => n.categoryId === filterCategoryId);
  }, [notes, filterCategoryId]);

  const visibleIds = useMemo(() => new Set(visibleNotes.map((n) => n.id)), [visibleNotes]);
  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);

  const visibleLinks = useMemo(
    () => links.filter((l) => visibleIds.has(l.fromId) && visibleIds.has(l.toId)),
    [links, visibleIds]
  );

  const toWorld = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
    setSelectedLinkId(null);
    if (linkSourceId) {
      setLinkSourceId(null);
      return;
    }
    dragRef.current = {
      type: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent<HTMLDivElement>, note: Note) => {
    e.stopPropagation();
    setSelectedLinkId(null);

    if (connectMode || linkSourceId) {
      if (!linkSourceId) {
        setLinkSourceId(note.id);
      } else if (linkSourceId === note.id) {
        setLinkSourceId(null);
      } else {
        onAddLink(linkSourceId, note.id);
        setLinkSourceId(null);
        setConnectMode(false);
      }
      return;
    }

    dragRef.current = {
      type: 'node',
      noteId: note.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: note.x,
      origY: note.y,
      moved: false,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (linkSourceId) {
      setCursorWorld(toWorld(e.clientX, e.clientY));
    }
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;

    if (drag.type === 'pan') {
      setPan({ x: drag.origX + dx, y: drag.origY + dy });
    } else if (drag.type === 'node' && drag.noteId) {
      onMoveNote(drag.noteId, drag.origX + dx / zoom, drag.origY + dy / zoom);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const resetView = () => {
    setPan({ x: 40, y: 30 });
    setZoom(1);
  };

  const handleCreateNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeTitle.trim()) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom - NODE_W / 2 : 360;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom - NODE_H / 2 : 220;
    onQuickCreateNode(newNodeTitle.trim(), newNodeCategoryId, cx, cy);
    setNewNodeTitle('');
    setShowAddNode(false);
  };

  const computeEdgePath = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const curve = Math.min(110, Math.max(40, Math.hypot(dx, dy) * 0.35));
    const cx1 = Math.abs(dx) >= Math.abs(dy) ? x1 + Math.sign(dx || 1) * curve : x1;
    const cy1 = Math.abs(dx) >= Math.abs(dy) ? y1 : y1 + Math.sign(dy || 1) * curve;
    const cx2 = Math.abs(dx) >= Math.abs(dy) ? x2 - Math.sign(dx || 1) * curve : x2;
    const cy2 = Math.abs(dx) >= Math.abs(dy) ? y2 : y2 - Math.sign(dy || 1) * curve;
    return {
      d: `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`,
      mx: (x1 + x2) / 2,
      my: (y1 + y2) / 2,
    };
  };

  const selectedLink = selectedLinkId ? visibleLinks.find((l) => l.id === selectedLinkId) || null : null;
  const sourceNote = linkSourceId ? noteMap.get(linkSourceId) || null : null;

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[var(--canvas)]">
      {/* Compact toolbar */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)]/90 px-3 py-2 md:px-5 backdrop-blur-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={onOpenProjects}
            className="flex min-h-[38px] max-w-[170px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors"
            title="Cambiar proyecto o empezar otro mapa"
          >
            <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
            <span className="truncate">{projectName}</span>
          </button>

          <button
            type="button"
            onClick={onSaveMapFile}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
            title="Guardar archivo de este mapa"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Guardar mapa</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setConnectMode((v) => !v);
              setLinkSourceId(null);
            }}
            className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
              connectMode || linkSourceId
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{linkSourceId ? 'Elige destino' : connectMode ? 'Conectando...' : 'Conectar ideas'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddNode((v) => !v)}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nueva idea</span>
          </button>

          <button
            type="button"
            onClick={onAutoLayout}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap"
            title="Organizar automáticamente"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Ordenar</span>
          </button>

          <div className="ml-1 hidden items-center gap-1 border-l border-[var(--line)] pl-2 lg:flex">
            <button
              type="button"
              onClick={() => setFilterCategoryId('all')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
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
                className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterCategoryId === cat.id
                    ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            aria-label="Alejar"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[42px] text-center text-xs font-medium text-[var(--ink-muted)] tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            aria-label="Acercar"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
            title="Centrar vista"
            aria-label="Centrar vista"
          >
            <Maximize className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline quick-add node popover */}
      {showAddNode && (
        <form
          onSubmit={handleCreateNode}
          className="absolute left-4 top-16 z-20 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-lg"
        >
          <input
            type="text"
            value={newNodeTitle}
            onChange={(e) => setNewNodeTitle(e.target.value)}
            placeholder="Título de la idea..."
            autoFocus
            className="h-10 rounded-lg bg-[var(--surface-muted)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
          />
          <div className="flex items-center justify-between gap-2">
            <select
              value={newNodeCategoryId}
              onChange={(e) => setNewNodeCategoryId(e.target.value)}
              className="h-9 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 text-xs text-[var(--ink-secondary)] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddNode(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
              >
                Agregar
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Selected link editor */}
      {selectedLink && (
        <div className="absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 shadow-lg md:bottom-6">
          <input
            type="text"
            value={linkLabelDraft}
            onChange={(e) => setLinkLabelDraft(e.target.value)}
            onBlur={() => onUpdateLinkLabel(selectedLink.id, linkLabelDraft.trim())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onUpdateLinkLabel(selectedLink.id, linkLabelDraft.trim());
                setSelectedLinkId(null);
              }
            }}
            placeholder="Relación (ej: inspira)"
            className="h-8 w-40 rounded-md bg-[var(--surface-muted)] px-2.5 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              onRemoveLink(selectedLink.id);
              setSelectedLinkId(null);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/10"
            title="Eliminar conexión"
            aria-label="Eliminar conexión"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Interactive Pan/Zoom Brainstorming Canvas */}
      <div
        ref={containerRef}
        data-canvas-bg="true"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`brainstorm-grid relative flex-1 touch-none select-none overflow-hidden ${
          connectMode || linkSourceId ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        <div
          data-canvas-bg="true"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
          className="relative h-[1600px] w-[2200px]"
        >
          {/* SVG synaptic connections layer */}
          <svg
            width="2200"
            height="1600"
            className="pointer-events-none absolute inset-0 overflow-visible"
            aria-hidden="true"
          >
            {visibleLinks.map((link) => {
              const from = noteMap.get(link.fromId);
              const to = noteMap.get(link.toId);
              if (!from || !to) return null;
              const edge = computeEdgePath(
                from.x + NODE_W / 2,
                from.y + NODE_H / 2,
                to.x + NODE_W / 2,
                to.y + NODE_H / 2
              );
              const isSelected = selectedLinkId === link.id;
              return (
                <g key={link.id} className="pointer-events-auto cursor-pointer">
                  <path
                    d={edge.d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="16"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId(link.id);
                      setLinkLabelDraft(link.label || '');
                    }}
                  />
                  <path
                    d={edge.d}
                    fill="none"
                    stroke={isSelected ? 'var(--accent)' : 'var(--line-strong)'}
                    strokeWidth={isSelected ? '2.6' : '2'}
                    strokeLinecap="round"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId(link.id);
                      setLinkLabelDraft(link.label || '');
                    }}
                  />
                  {/* Midpoint synaptic node */}
                  <circle
                    cx={edge.mx}
                    cy={edge.my}
                    r={isSelected ? 5.5 : 4}
                    fill={isSelected ? 'var(--accent)' : 'var(--spark)'}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLinkId(link.id);
                      setLinkLabelDraft(link.label || '');
                    }}
                  />
                  {link.label && (
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedLinkId(link.id);
                        setLinkLabelDraft(link.label || '');
                      }}
                    >
                      <rect
                        x={edge.mx - Math.max(26, link.label.length * 4)}
                        y={edge.my - 23}
                        width={Math.max(52, link.label.length * 8)}
                        height={18}
                        rx={5}
                        fill="var(--surface)"
                        stroke="var(--line)"
                      />
                      <text
                        x={edge.mx}
                        y={edge.my - 11}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="500"
                        fill="var(--ink-secondary)"
                      >
                        {link.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live dashed synapse line while connecting */}
            {sourceNote && cursorWorld && (
              <path
                d={computeEdgePath(
                  sourceNote.x + NODE_W / 2,
                  sourceNote.y + NODE_H / 2,
                  cursorWorld.x,
                  cursorWorld.y
                ).d}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeDasharray="6 6"
              />
            )}
          </svg>

          {/* Draggable idea & note nodes */}
          {visibleNotes.map((note) => {
            const cat = categoryMap.get(note.categoryId);
            const isSource = linkSourceId === note.id;
            return (
              <div
                key={note.id}
                onPointerDown={(e) => handleNodePointerDown(e, note)}
                onDoubleClick={() => onOpenNote(note.id)}
                style={{
                  transform: `translate(${note.x}px, ${note.y}px)`,
                  width: NODE_W,
                  minHeight: NODE_H,
                }}
                className={`group absolute left-0 top-0 flex flex-col justify-between rounded-xl border bg-[var(--surface)] p-3.5 shadow-sm transition-shadow ${
                  isSource
                    ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                    : 'border-[var(--line)] hover:border-[var(--line-strong)] hover:shadow-md'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--ink)]">
                    {note.title || 'Sin título'}
                  </h4>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenNote(note.id);
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] opacity-80 hover:bg-[var(--surface-muted)] hover:text-[var(--accent)] hover:opacity-100 transition-colors"
                    title="Abrir para editar"
                    aria-label="Abrir para editar"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cat?.color || '#64748B' }}
                    />
                    <span className="truncate">{cat?.name || 'General'}</span>
                  </span>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setLinkSourceId(isSource ? null : note.id);
                    }}
                    className={`rounded p-1 transition-colors ${
                      isSource
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--accent)]'
                    }`}
                    title="Trazar conexión sináptica"
                    aria-label="Trazar conexión sináptica"
                  >
                    <Link2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quiet usage hint */}
        {visibleNotes.length > 0 && (
          <div className="pointer-events-none absolute bottom-20 right-4 hidden text-[11px] text-[var(--ink-muted)] md:bottom-4 md:block">
            Arrastra para mover · Doble clic para editar · Toca una línea para nombrar o borrar
          </div>
        )}
      </div>
    </div>
  );
};
