import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FolderKanban,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Project } from '../types';

interface ProjectsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, markCurrentCompleted: boolean) => void;
  onRenameProject: (id: string, name: string) => void;
  onToggleCompleted: (id: string) => void;
  onExportProject: (project: Project) => void;
  onImportFile: (file: File) => void;
  onDeleteProject: (project: Project) => void;
}

export const ProjectsModal: React.FC<ProjectsModalProps> = ({
  isOpen,
  onClose,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onRenameProject,
  onToggleCompleted,
  onExportProject,
  onImportFile,
  onDeleteProject,
}) => {
  const [newName, setNewName] = useState('');
  const [markFinished, setMarkFinished] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim() || `Proyecto ${projects.length + 1}`;
    onCreateProject(clean, markFinished);
    setNewName('');
    setMarkFinished(false);
    onClose();
  };

  const commitRename = (id: string) => {
    const clean = draftName.trim();
    if (clean) onRenameProject(id, clean);
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="projects-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-[var(--accent)]" />
            <h2 id="projects-modal-title" className="text-base font-semibold text-[var(--ink)]">
              Proyectos y mapas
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

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {/* Save current & start a new isolated project/map */}
          <form
            onSubmit={handleCreate}
            className="rounded-xl border border-[var(--line)] bg-[var(--canvas)] p-4"
          >
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Empezar otro proyecto o mapa limpio
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={`Nombre (ej. Proyecto ${projects.length + 1})`}
                className="h-10 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white hover:bg-[var(--accent-hover)] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Crear mapa</span>
              </button>
            </div>
            {activeProject && !activeProject.completed && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={markFinished}
                  onChange={(e) => setMarkFinished(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent)]"
                />
                <span>
                  Marcar <strong className="font-medium text-[var(--ink)]">{activeProject.name}</strong> como terminado al guardar
                </span>
              </label>
            )}
          </form>

          {/* List of isolated projects */}
          <div className="mt-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">
                Tus proyectos ({projects.length})
              </h3>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Abrir mapa guardado (.json)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportFile(file);
                    onClose();
                  }
                  e.target.value = '';
                }}
              />
            </div>

            <ul className="mt-2.5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
              {projects.map((project) => {
                const isActive = project.id === activeProjectId;
                const isEditing = editingId === project.id;
                const updatedLabel = new Date(project.updatedAt).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                });

                return (
                  <li key={project.id} className="flex items-center justify-between gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onBlur={() => commitRename(project.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename(project.id);
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="h-8 w-full rounded-md border border-[var(--accent)] bg-[var(--surface)] px-2 text-sm font-medium text-[var(--ink)] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(project.id)}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--accent)] hover:bg-[var(--surface-muted)]"
                            aria-label="Guardar nombre"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(project.id);
                            onClose();
                          }}
                          className="group w-full text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`truncate text-sm font-semibold transition-colors ${
                                isActive
                                  ? 'text-[var(--accent)]'
                                  : 'text-[var(--ink)] group-hover:text-[var(--accent)]'
                              }`}
                            >
                              {project.name}
                            </span>
                            {isActive && (
                              <span className="shrink-0 text-[11px] font-medium text-[var(--accent)]">
                                · Abierto
                              </span>
                            )}
                            {project.completed && (
                              <span className="shrink-0 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                · Terminado
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--ink-muted)] tabular-nums">
                            {project.notes.length} {project.notes.length === 1 ? 'nota' : 'notas'} · {project.links.length}{' '}
                            {project.links.length === 1 ? 'conexión' : 'conexiones'} · {updatedLabel}
                          </p>
                        </button>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onToggleCompleted(project.id)}
                        className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                          project.completed
                            ? 'text-emerald-600 dark:text-emerald-400 hover:bg-[var(--surface-muted)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                        }`}
                        title={project.completed ? 'Marcar como en curso' : 'Marcar mapa como terminado'}
                        aria-label={project.completed ? 'Marcar como en curso' : 'Marcar mapa como terminado'}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(project.id);
                          setDraftName(project.name);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        title="Renombrar proyecto"
                        aria-label="Renombrar proyecto"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onExportProject(project)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                        title="Descargar archivo de este mapa (.json)"
                        aria-label="Descargar archivo de este mapa"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      {projects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                          title="Eliminar proyecto"
                          aria-label="Eliminar proyecto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
