import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, STARTER_LINKS, STARTER_NOTES } from '../data/defaults';
import type { AppSettings, Category, Note, NoteLink, Project } from '../types';

const KEYS = {
  projects: 'sinapsis_projects_v1',
  activeProjectId: 'sinapsis_active_project_v1',
  notes: 'sinapsis_notes_v1',
  links: 'sinapsis_links_v1',
  categories: 'sinapsis_categories_v1',
  settings: 'sinapsis_settings_v1',
};

const LEGACY_KEYS = {
  notes: 'sinapis_notes_v1',
  links: 'sinapis_links_v1',
  categories: 'sinapis_categories_v1',
  settings: 'sinapis_settings_v1',
};

function readWithLegacy<T>(key: string, legacyKey: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key) ?? window.localStorage.getItem(legacyKey);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankProject(name: string): Project {
  const now = Date.now();
  return {
    id: createId('proj'),
    name: name.trim() || 'Nuevo proyecto',
    notes: [],
    links: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    activeNoteId: null,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadInitialData(): {
  projects: Project[];
  activeProjectId: string;
  settings: AppSettings;
} {
  const settings = {
    ...DEFAULT_SETTINGS,
    ...readWithLegacy<Partial<AppSettings>>(KEYS.settings, LEGACY_KEYS.settings, {}),
  };

  const savedProjects = readJSON<Project[] | null>(KEYS.projects, null);
  if (Array.isArray(savedProjects) && savedProjects.length > 0) {
    const savedActiveId = window.localStorage.getItem(KEYS.activeProjectId);
    const activeProjectId =
      savedActiveId && savedProjects.some((p) => p.id === savedActiveId)
        ? savedActiveId
        : savedProjects[0].id;
    return {
      projects: savedProjects.map((p) => ({
        ...p,
        categories: Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : DEFAULT_CATEGORIES,
        notes: Array.isArray(p.notes) ? p.notes : [],
        links: Array.isArray(p.links) ? p.links : [],
      })),
      activeProjectId,
      settings,
    };
  }

  // Migrate single-workspace data into the first project seamlessly
  const hasNotes =
    window.localStorage.getItem(KEYS.notes) !== null ||
    window.localStorage.getItem(LEGACY_KEYS.notes) !== null;
  const loadedNotes = hasNotes
    ? readWithLegacy<Note[]>(KEYS.notes, LEGACY_KEYS.notes, [])
    : STARTER_NOTES;
  const notes = loadedNotes.map((n) =>
    n.id === 'note-welcome' && n.title === 'Bienvenido a Sinapis'
      ? {
          ...n,
          title: 'Bienvenido a Sinapsis',
          content: n.content.replace(/Sinapis/g, 'Sinapsis'),
        }
      : n.id === 'note-idea-3' && n.content.includes('Sinapis')
      ? { ...n, content: n.content.replace(/Sinapis/g, 'Sinapsis') }
      : n
  );
  const links = hasNotes
    ? readWithLegacy<NoteLink[]>(KEYS.links, LEGACY_KEYS.links, [])
    : STARTER_LINKS;
  const categories = readWithLegacy<Category[]>(
    KEYS.categories,
    LEGACY_KEYS.categories,
    DEFAULT_CATEGORIES
  );

  const now = Date.now();
  const initialProject: Project = {
    id: 'proj-default',
    name: 'Proyecto principal',
    notes,
    links,
    categories: categories.length > 0 ? categories : DEFAULT_CATEGORIES,
    activeNoteId: notes[0]?.id || null,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };

  return {
    projects: [initialProject],
    activeProjectId: initialProject.id,
    settings,
  };
}

export function saveProjects(projects: Project[], activeProjectId: string): void {
  try {
    window.localStorage.setItem(KEYS.projects, JSON.stringify(projects));
    window.localStorage.setItem(KEYS.activeProjectId, activeProjectId);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function exportProjectFile(project: Project): void {
  const slug =
    project.name
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'mapa';

  const payload = {
    app: 'Sinapsis',
    type: 'project',
    version: 2,
    exportedAt: new Date().toISOString(),
    project,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sinapsis-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLocalBackup(data: {
  projects: Project[];
  activeProjectId: string;
}): void {
  const payload = {
    app: 'Sinapsis',
    type: 'workspace',
    version: 2,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sinapsis-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseProjectOrBackup(raw: string):
  | { kind: 'project'; project: Project }
  | { kind: 'workspace'; projects: Project[]; activeProjectId?: string }
  | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    // Single exported project/map file
    if (parsed.project && Array.isArray(parsed.project.notes)) {
      const p = parsed.project as Project;
      return {
        kind: 'project',
        project: {
          ...p,
          id: createId('proj'),
          name: p.name || 'Mapa importado',
          links: Array.isArray(p.links) ? p.links : [],
          categories: Array.isArray(p.categories) && p.categories.length > 0 ? p.categories : DEFAULT_CATEGORIES,
          createdAt: p.createdAt || Date.now(),
          updatedAt: Date.now(),
        },
      };
    }

    // Full multi-project workspace backup
    if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
      return {
        kind: 'workspace',
        projects: parsed.projects,
        activeProjectId: parsed.activeProjectId,
      };
    }

    // Legacy single-project backup ({ notes, links, categories })
    if (Array.isArray(parsed.notes)) {
      const now = Date.now();
      return {
        kind: 'project',
        project: {
          id: createId('proj'),
          name: 'Proyecto importado',
          notes: parsed.notes,
          links: Array.isArray(parsed.links) ? parsed.links : [],
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : DEFAULT_CATEGORIES,
          activeNoteId: parsed.notes[0]?.id || null,
          createdAt: now,
          updatedAt: now,
        },
      };
    }

    return null;
  } catch {
    return null;
  }
}
