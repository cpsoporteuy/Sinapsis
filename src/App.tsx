import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FolderKanban,
  Lightbulb,
  Network,
  PenLine,
  Settings,
  WifiOff,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BrainstormMapView } from './components/BrainstormMapView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ProjectsModal } from './components/ProjectsModal';
import { QuickIdeasView } from './components/QuickIdeasView';
import { QuickNoteModal } from './components/QuickNoteModal';
import { SettingsModal } from './components/SettingsModal';
import { SinapsisLogo } from './components/SinapsisLogo';
import { WriterView } from './components/WriterView';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  clearFolderHandle,
  isLocalFolderSupported,
  loadFolderHandle,
  pickLocalFolder,
  queryFolderPermission,
  writeAllToLocalFolder,
} from './services/localFolderSync';
import { triggerAndroidQuickNoteNotification } from './services/androidQuickAccess';
import {
  clearInMemoryAccessToken,
  getInMemoryAccessToken,
  initGoogleAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from './services/googleAuth';
import {
  deleteGoogleDoc,
  DriveAuthError,
  ensureSinapsisFolder,
  listSinapsisDocs,
  upsertGoogleDoc,
} from './services/googleDrive';
import {
  createBlankProject,
  createId,
  exportLocalBackup,
  exportProjectFile,
  loadInitialData,
  parseProjectOrBackup,
  saveProjects,
  saveSettings,
} from './services/storage';
import { exportAllToWord, exportNoteToWord } from './services/wordExport';
import type {
  AppSettings,
  Category,
  ConfirmationState,
  DriveDocItem,
  Note,
  NoteLink,
  Project,
  WorkspaceView,
} from './types';

export default function App() {
  const initial = useRef(loadInitialData());
  const [projects, setProjects] = useState<Project[]>(initial.current.projects);
  const [activeProjectId, setActiveProjectId] = useState<string>(initial.current.activeProjectId);
  const [settings, setSettings] = useState<AppSettings>(initial.current.settings);

  const [view, setView] = useState<WorkspaceView>('ideas');
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [quickNoteOpen, setQuickNoteOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmationState | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const notes = activeProject.notes;
  const links = activeProject.links;
  const categories = activeProject.categories;
  const activeNoteId = activeProject.activeNoteId ?? notes[0]?.id ?? null;

  // Local folder periodic auto-save state
  const localFolderSupported = isLocalFolderSupported();
  const folderHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const [localFolderName, setLocalFolderName] = useState<string | null>(null);
  const [localFolderNeedsPermission, setLocalFolderNeedsPermission] = useState(false);
  const [localLastSavedAt, setLocalLastSavedAt] = useState<number | null>(null);
  const [localSaving, setLocalSaving] = useState(false);
  const localDirtyRef = useRef(false);

  // Google Drive Auth state (token kept strictly in memory inside googleAuth.ts)
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [driveAuthNotice, setDriveAuthNotice] = useState<string | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [driveDocs, setDriveDocs] = useState<DriveDocItem[]>([]);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const autoSyncTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef({ projects, activeProjectId });
  latestStateRef.current = { projects, activeProjectId };

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateProjectById = useCallback(
    (projectId: string, updater: (project: Project) => Project) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? updater(p) : p))
      );
    },
    []
  );

  const updateActiveProject = useCallback(
    (updater: (project: Project) => Project) => {
      updateProjectById(activeProject.id, updater);
    },
    [activeProject.id, updateProjectById]
  );

  const setActiveNoteId = useCallback(
    (noteId: string | null) => {
      updateActiveProject((p) => ({ ...p, activeNoteId: noteId }));
    },
    [updateActiveProject]
  );

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      root.removeAttribute('data-theme');
    } else if (settings.theme === 'paper') {
      root.classList.remove('dark');
      root.setAttribute('data-theme', 'paper');
    } else {
      root.classList.remove('dark');
      root.removeAttribute('data-theme');
    }
  }, [settings.theme]);

  // Persist projects & mark dirty for local folder auto-save
  const didMountRef = useRef(false);
  useEffect(() => {
    saveProjects(projects, activeProjectId);
    if (didMountRef.current) localDirtyRef.current = true;
  }, [projects, activeProjectId]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    didMountRef.current = true;
  }, []);

  // Load persisted local folder handle if available
  useEffect(() => {
    if (!localFolderSupported) return;
    let active = true;
    void loadFolderHandle().then(async (handle) => {
      if (!active || !handle) return;
      folderHandleRef.current = handle;
      setLocalFolderName(handle.name);
      const perm = await queryFolderPermission(handle, false);
      if (active) setLocalFolderNeedsPermission(perm !== 'granted');
    });
    return () => {
      active = false;
    };
  }, [localFolderSupported]);

  // Periodic automatic local folder save when changes occurred
  useEffect(() => {
    if (!settings.localAutoSaveEnabled || !localFolderName || localFolderNeedsPermission) return;
    const intervalMs = Math.max(15, settings.localAutoSaveIntervalSec) * 1000;
    const timer = window.setInterval(async () => {
      if (!localDirtyRef.current || !folderHandleRef.current) return;
      try {
        const { projects: pList, activeProjectId: pId } = latestStateRef.current;
        const result = await writeAllToLocalFolder(folderHandleRef.current, pList, pId);
        localDirtyRef.current = false;
        setLocalLastSavedAt(result.savedAt);
      } catch (err) {
        if (err instanceof Error && err.message === 'PERMISSION_REQUIRED') {
          setLocalFolderNeedsPermission(true);
        }
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [settings.localAutoSaveEnabled, settings.localAutoSaveIntervalSec, localFolderName, localFolderNeedsPermission]);

  // Launch Quick Note immediately when opened from Android/OS shortcut (?quick=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('quick') === '1') {
      setQuickNoteOpen(true);
      params.delete('quick');
      const nextSearch = params.toString();
      const nextUrl = window.location.pathname + (nextSearch ? `?${nextSearch}` : '') + window.location.hash;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Global keyboard shortcut for Quick Note (Ctrl+Alt+N or Cmd/Ctrl+Shift+K)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const isCtrlAltN = (e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'n';
      const isShiftK = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k';
      if (isCtrlAltN || isShiftK) {
        e.preventDefault();
        setQuickNoteOpen(true);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    const onOpenQuick = () => setQuickNoteOpen(true);
    window.addEventListener('sinapsis:open-quick-note', onOpenQuick);
    return () => {
      window.removeEventListener('keydown', onGlobalKey);
      window.removeEventListener('sinapsis:open-quick-note', onOpenQuick);
    };
  }, []);

  // Initialize Google Auth state listener
  useEffect(() => {
    return initGoogleAuth(
      (user) => {
        setDriveUser(user);
        setDriveAuthNotice(null);
      },
      () => {
        setDriveUser(null);
        setDriveDocs([]);
      }
    );
  }, []);

  // Exit Focus Mode on Escape
  useEffect(() => {
    if (!isFocusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFocusMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFocusMode]);

  const handleDriveAuthExpired = useCallback(() => {
    clearInMemoryAccessToken();
    setDriveUser(null);
    setDriveDocs([]);
    setDriveAuthNotice('Tu sesión de Google Drive venció. Vuelve a iniciar sesión.');
    showToast('Vuelve a conectar Google Drive para sincronizar.');
  }, [showToast]);

  const getRelatedNotesFor = useCallback(
    (project: Project, noteId: string): Note[] => {
      const relatedIds = project.links
        .filter((l) => l.fromId === noteId || l.toId === noteId)
        .map((l) => (l.fromId === noteId ? l.toId : l.fromId));
      return project.notes.filter((n) => relatedIds.includes(n.id));
    },
    []
  );

  const performSyncNote = useCallback(
    async (projectId: string, note: Note, silent = false) => {
      const token = getInMemoryAccessToken();
      if (!token) {
        if (!silent) {
          setSettingsOpen(true);
          showToast('Conecta Google Drive en Configuración para sincronizar.');
        }
        return;
      }

      updateProjectById(projectId, (p) => ({
        ...p,
        notes: p.notes.map((n) => (n.id === note.id ? { ...n, syncState: 'syncing' } : n)),
      }));

      try {
        const folderId = await ensureSinapsisFolder(token, settings.driveFolderId);
        if (folderId !== settings.driveFolderId) {
          setSettings((prev) => ({ ...prev, driveFolderId: folderId }));
        }
        const targetProj =
          latestStateRef.current.projects.find((p) => p.id === projectId) || activeProject;
        const category = targetProj.categories.find((c) => c.id === note.categoryId);
        const related = getRelatedNotesFor(targetProj, note.id);
        const result = await upsertGoogleDoc(token, note, category, related, folderId);

        updateProjectById(projectId, (p) => ({
          ...p,
          notes: p.notes.map((n) =>
            n.id === note.id
              ? {
                  ...n,
                  driveFileId: result.fileId,
                  driveWebUrl: result.webViewLink,
                  driveSyncedAt: result.syncedAt,
                  syncState: 'synced',
                }
              : n
          ),
        }));
        if (!silent) showToast('Guardado en Documentos de Google Drive.');
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleDriveAuthExpired();
          return;
        }
        updateProjectById(projectId, (p) => ({
          ...p,
          notes: p.notes.map((n) => (n.id === note.id ? { ...n, syncState: 'error' } : n)),
        }));
        if (!silent) showToast('No se pudo sincronizar con Google Drive.');
      }
    },
    [activeProject, getRelatedNotesFor, handleDriveAuthExpired, settings.driveFolderId, showToast, updateProjectById]
  );

  const scheduleAutoSync = useCallback(
    (projectId: string, noteId: string) => {
      if (!settings.autoSyncDrive || !settings.driveAutoSyncConfirmed) return;
      if (!getInMemoryAccessToken()) return;

      if (autoSyncTimerRef.current) window.clearTimeout(autoSyncTimerRef.current);
      autoSyncTimerRef.current = window.setTimeout(() => {
        const proj = latestStateRef.current.projects.find((p) => p.id === projectId);
        const target = proj?.notes.find((n) => n.id === noteId);
        if (proj && target) {
          void performSyncNote(proj.id, target, true);
        }
      }, 2800);
    },
    [performSyncNote, settings.autoSyncDrive, settings.driveAutoSyncConfirmed]
  );

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveLocalNow = async (requestPermission = true) => {
    const handle = folderHandleRef.current;
    if (!handle) return;
    setLocalSaving(true);
    try {
      const perm = await queryFolderPermission(handle, requestPermission);
      if (perm !== 'granted') {
        setLocalFolderNeedsPermission(true);
        showToast('Permite el acceso a la carpeta para guardar.');
        return;
      }
      setLocalFolderNeedsPermission(false);
      const { projects: pList, activeProjectId: pId } = latestStateRef.current;
      const result = await writeAllToLocalFolder(handle, pList, pId);
      localDirtyRef.current = false;
      setLocalLastSavedAt(result.savedAt);
      showToast(`Guardado en carpeta "${handle.name}".`);
    } catch {
      showToast('No se pudo guardar en la carpeta local.');
    } finally {
      setLocalSaving(false);
    }
  };

  const handlePickLocalFolder = async () => {
    try {
      const handle = await pickLocalFolder();
      if (!handle) return;
      folderHandleRef.current = handle;
      setLocalFolderName(handle.name);
      setLocalFolderNeedsPermission(false);
      setSettings((prev) => ({ ...prev, localAutoSaveEnabled: true }));
      await handleSaveLocalNow(false);
    } catch {
      // User cancelled picker cleanly
    }
  };

  const handleUnlinkLocalFolder = async () => {
    await clearFolderHandle();
    folderHandleRef.current = null;
    setLocalFolderName(null);
    setLocalFolderNeedsPermission(false);
    setLocalLastSavedAt(null);
    setSettings((prev) => ({ ...prev, localAutoSaveEnabled: false }));
    showToast('Carpeta local desvinculada.');
  };

  const handleToggleAutoSync = (nextEnabled: boolean) => {
    if (!nextEnabled) {
      setSettings((prev) => ({ ...prev, autoSyncDrive: false }));
      return;
    }
    if (settings.driveAutoSyncConfirmed) {
      setSettings((prev) => ({ ...prev, autoSyncDrive: true }));
      return;
    }
    setConfirmDialog({
      title: '¿Activar guardado automático en Google Drive?',
      message:
        'Al activarlo, Sinapsis creará y actualizará automáticamente los documentos que edites dentro de tu carpeta Sinapsis en Google Drive.',
      confirmLabel: 'Activar sincronización',
      onConfirm: () => {
        setSettings((prev) => ({
          ...prev,
          autoSyncDrive: true,
          driveAutoSyncConfirmed: true,
        }));
        showToast('Sincronización automática con Google Drive activada.');
      },
    });
  };

  const handleConnectDrive = async () => {
    setIsSigningIn(true);
    setDriveAuthNotice(null);
    try {
      const { user } = await signInWithGoogleDrive();
      setDriveUser(user);
      showToast('Google Drive conectado correctamente.');
    } catch {
      setDriveAuthNotice('No se pudo conectar. Permite ventanas emergentes e inténtalo de nuevo.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDisconnectDrive = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setDriveDocs([]);
    setSettings((prev) => ({ ...prev, autoSyncDrive: false }));
    showToast('Google Drive desconectado.');
  };

  const handleSyncNoteWithConfirm = (note: Note) => {
    if (!driveUser || !getInMemoryAccessToken()) {
      setSettingsOpen(true);
      showToast('Conecta tu cuenta de Google en Configuración.');
      return;
    }

    if (note.driveFileId) {
      setConfirmDialog({
        title: `¿Actualizar "${note.title || 'Sin título'}" en Google Drive?`,
        message: 'Se reemplazará el contenido del documento vinculado en tu carpeta Sinapsis de Google Drive.',
        confirmLabel: 'Actualizar documento',
        onConfirm: async () => {
          await performSyncNote(activeProject.id, note, false);
        },
      });
    } else {
      void performSyncNote(activeProject.id, note, false);
    }
  };

  const handleSyncAllToDrive = () => {
    const token = getInMemoryAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }
    setConfirmDialog({
      title: `¿Sincronizar "${activeProject.name}" con Google Drive?`,
      message: `Se crearán o actualizarán ${notes.length} documento(s) de este proyecto en tu carpeta Sinapsis de Google Drive.`,
      confirmLabel: 'Sincronizar ahora',
      onConfirm: async () => {
        setIsSyncingAll(true);
        try {
          for (const note of notes) {
            await performSyncNote(activeProject.id, note, true);
          }
          showToast('Notas del proyecto sincronizadas con Google Drive.');
        } finally {
          setIsSyncingAll(false);
        }
      },
    });
  };

  const handleLoadDriveDocs = async () => {
    const token = getInMemoryAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }
    try {
      const folderId = await ensureSinapsisFolder(token, settings.driveFolderId);
      if (folderId !== settings.driveFolderId) {
        setSettings((prev) => ({ ...prev, driveFolderId: folderId }));
      }
      const docs = await listSinapsisDocs(token, folderId);
      setDriveDocs(docs);
      if (docs.length === 0) {
        showToast('La carpeta Sinapsis en Drive aún no tiene documentos.');
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleDriveAuthExpired();
      } else {
        showToast('No se pudieron cargar los documentos de Drive.');
      }
    }
  };

  const handleDeleteDriveDoc = (doc: DriveDocItem) => {
    const token = getInMemoryAccessToken();
    if (!token) {
      handleDriveAuthExpired();
      return;
    }
    setConfirmDialog({
      title: `¿Eliminar "${doc.name}" de Google Drive?`,
      message: 'Esta acción eliminará el documento en tu Google Drive. Tu copia local en Sinapsis se conservará.',
      confirmLabel: 'Eliminar de Drive',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteGoogleDoc(token, doc.id);
          setDriveDocs((prev) => prev.filter((d) => d.id !== doc.id));
          setProjects((prev) =>
            prev.map((proj) => ({
              ...proj,
              notes: proj.notes.map((n) =>
                n.driveFileId === doc.id
                  ? { ...n, driveFileId: undefined, driveWebUrl: undefined, driveSyncedAt: undefined, syncState: 'local' }
                  : n
              ),
            }))
          );
          showToast('Documento eliminado de Google Drive.');
        } catch (err) {
          if (err instanceof DriveAuthError) {
            handleDriveAuthExpired();
          } else {
            showToast('No se pudo eliminar el documento de Drive.');
          }
        }
      },
    });
  };

  // Project / Map Isolation Handlers
  const handleSelectProject = (id: string) => {
    setActiveProjectId(id);
    setIsFocusMode(false);
    const target = projects.find((p) => p.id === id);
    if (target) showToast(`Proyecto activo: ${target.name}`);
  };

  const handleCreateProject = (name: string, markCurrentCompleted: boolean) => {
    const fresh = createBlankProject(name);
    setProjects((prev) => {
      const updatedPrev = markCurrentCompleted
        ? prev.map((p) =>
            p.id === activeProject.id ? { ...p, completed: true, updatedAt: Date.now() } : p
          )
        : prev;
      return [fresh, ...updatedPrev];
    });
    setActiveProjectId(fresh.id);
    setIsFocusMode(false);
    showToast(`Nuevo proyecto "${fresh.name}" listo.`);
  };

  const handleRenameProject = (id: string, name: string) => {
    updateProjectById(id, (p) => ({ ...p, name, updatedAt: Date.now() }));
    showToast('Nombre actualizado.');
  };

  const handleToggleProjectCompleted = (id: string) => {
    updateProjectById(id, (p) => ({
      ...p,
      completed: !p.completed,
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteProject = (project: Project) => {
    if (projects.length <= 1) return;
    setConfirmDialog({
      title: `¿Eliminar el proyecto "${project.name}"?`,
      message: `Se borrarán sus ${project.notes.length} notas y ${project.links.length} conexiones. Esta acción no afecta a tus otros proyectos.`,
      confirmLabel: 'Eliminar proyecto',
      destructive: true,
      onConfirm: () => {
        setProjects((prev) => {
          const remaining = prev.filter((p) => p.id !== project.id);
          if (activeProjectId === project.id && remaining[0]) {
            setActiveProjectId(remaining[0].id);
          }
          return remaining;
        });
        showToast('Proyecto eliminado.');
      },
    });
  };

  // Note & Link Handlers scoped strictly to activeProject
  const handleCreateNote = (kind: 'document' | 'idea' = 'document', categoryId?: string) => {
    const now = Date.now();
    const angle = notes.length * 0.9;
    const newNote: Note = {
      id: createId('note'),
      title: '',
      content: '',
      kind,
      categoryId: categoryId || categories[0]?.id || 'cat-none',
      createdAt: now,
      updatedAt: now,
      x: Math.round(400 + Math.cos(angle) * 200),
      y: Math.round(250 + Math.sin(angle) * 140),
      syncState: 'local',
    };
    updateActiveProject((p) => ({
      ...p,
      notes: [newNote, ...p.notes],
      activeNoteId: newNote.id,
      updatedAt: now,
    }));
    setView('write');
  };

  const handleCaptureIdea = (
    title: string,
    content: string,
    categoryId: string,
    openAfter = false
  ) => {
    const now = Date.now();
    const angle = notes.length * 1.1;
    const idea: Note = {
      id: createId('idea'),
      title,
      content,
      kind: openAfter ? 'document' : 'idea',
      categoryId,
      createdAt: now,
      updatedAt: now,
      x: Math.round(420 + Math.cos(angle) * 240),
      y: Math.round(260 + Math.sin(angle) * 160),
      syncState: 'local',
    };
    updateActiveProject((p) => ({
      ...p,
      notes: [idea, ...p.notes],
      activeNoteId: openAfter ? idea.id : p.activeNoteId,
      updatedAt: now,
    }));
    if (openAfter) {
      setView('write');
      setIsFocusMode(false);
    }
    showToast(openAfter ? 'Nota creada y abierta.' : `Guardada en "${activeProject.name}".`);
  };

  const handleQuickCreateNode = (title: string, categoryId: string, x: number, y: number) => {
    const now = Date.now();
    const node: Note = {
      id: createId('node'),
      title,
      content: '',
      kind: 'idea',
      categoryId,
      createdAt: now,
      updatedAt: now,
      x: Math.max(20, Math.round(x)),
      y: Math.max(20, Math.round(y)),
      syncState: 'local',
    };
    updateActiveProject((p) => ({
      ...p,
      notes: [node, ...p.notes],
      updatedAt: now,
    }));
  };

  const handleUpdateNote = (id: string, patch: Partial<Note>) => {
    const now = Date.now();
    const projId = activeProject.id;
    updateProjectById(projId, (p) => ({
      ...p,
      notes: p.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now } : n)),
      updatedAt: now,
    }));
    if ('title' in patch || 'content' in patch || 'categoryId' in patch) {
      scheduleAutoSync(projId, id);
    }
  };

  const handleMoveNote = (id: string, x: number, y: number) => {
    updateActiveProject((p) => ({
      ...p,
      notes: p.notes.map((n) => (n.id === id ? { ...n, x: Math.max(0, x), y: Math.max(0, y) } : n)),
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteNote = (note: Note) => {
    setConfirmDialog({
      title: `¿Eliminar "${note.title || 'Sin título'}"?`,
      message: 'Se borrará de este proyecto y se quitarán sus conexiones en el mapa mental.',
      confirmLabel: 'Eliminar',
      destructive: true,
      onConfirm: () => {
        updateActiveProject((p) => {
          const nextNotes = p.notes.filter((n) => n.id !== note.id);
          const nextActive = p.activeNoteId === note.id ? nextNotes[0]?.id || null : p.activeNoteId;
          return {
            ...p,
            notes: nextNotes,
            links: p.links.filter((l) => l.fromId !== note.id && l.toId !== note.id),
            activeNoteId: nextActive,
            updatedAt: Date.now(),
          };
        });
        showToast('Nota eliminada.');
      },
    });
  };

  const handleAddLink = (fromId: string, toId: string, label?: string) => {
    if (fromId === toId) return;
    const exists = links.some(
      (l) =>
        (l.fromId === fromId && l.toId === toId) ||
        (l.fromId === toId && l.toId === fromId)
    );
    if (exists) {
      showToast('Estas notas ya están relacionadas.');
      return;
    }
    updateActiveProject((p) => ({
      ...p,
      links: [...p.links, { id: createId('link'), fromId, toId, label }],
      updatedAt: Date.now(),
    }));
    showToast('Conexión creada.');
  };

  const handleUpdateLinkLabel = (linkId: string, label: string) => {
    updateActiveProject((p) => ({
      ...p,
      links: p.links.map((l) => (l.id === linkId ? { ...l, label } : l)),
      updatedAt: Date.now(),
    }));
  };

  const handleRemoveLink = (linkId: string) => {
    updateActiveProject((p) => ({
      ...p,
      links: p.links.filter((l) => l.id !== linkId),
      updatedAt: Date.now(),
    }));
  };

  const handleAutoLayout = () => {
    const count = notes.length;
    if (count === 0) return;
    const cx = 460;
    const cy = 280;
    const radiusX = Math.min(360, 140 + count * 28);
    const radiusY = Math.min(260, 110 + count * 22);
    updateActiveProject((p) => ({
      ...p,
      notes: p.notes.map((n, idx) => {
        if (idx === 0) return { ...n, x: cx - 108, y: cy - 44 };
        const angle = ((idx - 1) / Math.max(1, count - 1)) * Math.PI * 2 - Math.PI / 2;
        return {
          ...n,
          x: Math.max(24, Math.round(cx + Math.cos(angle) * radiusX - 108)),
          y: Math.max(24, Math.round(cy + Math.sin(angle) * radiusY - 44)),
        };
      }),
      updatedAt: Date.now(),
    }));
    showToast('Mapa organizado.');
  };

  const handleAddCategory = (name: string, color: string) => {
    updateActiveProject((p) => ({
      ...p,
      categories: [...p.categories, { id: createId('cat'), name, color }],
      updatedAt: Date.now(),
    }));
    showToast('Categoría creada.');
  };

  const handleUpdateCategory = (id: string, patch: Partial<Category>) => {
    updateActiveProject((p) => ({
      ...p,
      categories: p.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      updatedAt: Date.now(),
    }));
  };

  const handleDeleteCategory = (id: string) => {
    updateActiveProject((p) => ({
      ...p,
      categories: p.categories.filter((c) => c.id !== id),
      notes: p.notes.map((n) => (n.categoryId === id ? { ...n, categoryId: 'cat-none' } : n)),
      updatedAt: Date.now(),
    }));
  };

  const handleExportWord = async (note: Note) => {
    try {
      const cat = categories.find((c) => c.id === note.categoryId);
      const related = getRelatedNotesFor(activeProject, note.id);
      await exportNoteToWord(note, cat, related);
      showToast('Archivo Word (.docx) descargado.');
    } catch {
      showToast('No se pudo exportar el archivo Word.');
    }
  };

  const handleExportAllWord = async () => {
    try {
      await exportAllToWord(notes, categories);
      showToast(`Proyecto "${activeProject.name}" exportado a Word.`);
    } catch {
      showToast('No se pudo exportar el proyecto.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseProjectOrBackup(text);
      if (!parsed) {
        showToast('El archivo no es un mapa ni respaldo válido de Sinapsis.');
        return;
      }

      if (parsed.kind === 'project') {
        // Open as its own isolated project so it never mixes with the current one
        setProjects((prev) => [parsed.project, ...prev]);
        setActiveProjectId(parsed.project.id);
        setIsFocusMode(false);
        showToast(`Mapa "${parsed.project.name}" abierto como proyecto independiente.`);
        return;
      }

      setConfirmDialog({
        title: '¿Restaurar todos los proyectos desde el respaldo?',
        message: `Se cargarán ${parsed.projects.length} proyecto(s) desde el archivo seleccionado.`,
        confirmLabel: 'Restaurar',
        onConfirm: () => {
          setProjects(parsed.projects);
          setActiveProjectId(
            parsed.activeProjectId && parsed.projects.some((p) => p.id === parsed.activeProjectId)
              ? parsed.activeProjectId
              : parsed.projects[0].id
          );
          showToast('Respaldo restaurado.');
        },
      });
    } catch {
      showToast('No se pudo leer el archivo seleccionado.');
    }
  };

  const navItems: { id: WorkspaceView; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'ideas', label: 'Ideas', shortLabel: 'Ideas', icon: <Lightbulb className="h-4 w-4" /> },
    { id: 'map', label: 'Mapa', shortLabel: 'Mapa', icon: <Network className="h-4 w-4" /> },
    { id: 'write', label: 'Escribir', shortLabel: 'Escribir', icon: <PenLine className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      {/* Clean 3-zone Top Bar */}
      {!isFocusMode && (
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 md:gap-8 md:px-6">
          {/* Zone 1: Sinapsis Neuron Logo + Wordmark */}
          <div className="flex shrink-0 items-center gap-2.5">
            <SinapsisLogo size={28} />
            <span className="whitespace-nowrap text-[17px] font-semibold tracking-tight text-[var(--ink)]">
              Sinapsis
            </span>
          </div>

          {/* Zone 2: Primary navigation tabs (desktop) */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="Principal">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`relative flex h-14 items-center gap-1.5 whitespace-nowrap px-1 text-sm font-medium transition-colors ${
                    active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Active Project switcher + Quick Note + Install + Settings gear */}
          <div className="flex min-w-0 shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProjectsOpen(true)}
              className="flex h-9 max-w-[130px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors sm:max-w-[180px]"
              title="Cambiar de proyecto o guardar mapa"
            >
              <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              <span className="truncate">{activeProject.name}</span>
              <ChevronDown className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
            </button>

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                className="hidden min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] lg:flex whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Instalar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors"
              title="Configuración"
              aria-label="Configuración"
            >
              <Settings className="h-[18px] w-[18px]" />
            </button>
          </div>
        </header>
      )}

      {/* Main workspace view */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {view === 'write' && (
          <WriterView
            notes={notes}
            links={links}
            categories={categories}
            settings={settings}
            activeNoteId={activeNoteId}
            isFocusMode={isFocusMode}
            isDriveConnected={Boolean(driveUser && getInMemoryAccessToken())}
            onSelectNote={(id) => setActiveNoteId(id)}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onAddLink={handleAddLink}
            onRemoveLink={handleRemoveLink}
            onToggleFocus={() => setIsFocusMode((v) => !v)}
            onToggleSpellCheck={() =>
              handleUpdateSettings({ spellCheck: !settings.spellCheck })
            }
            onExportWord={handleExportWord}
            onSyncNoteToDrive={handleSyncNoteWithConfirm}
            onOpenMap={() => setView('map')}
          />
        )}

        {view === 'ideas' && (
          <QuickIdeasView
            notes={notes}
            links={links}
            categories={categories}
            settings={settings}
            onCaptureIdea={handleCaptureIdea}
            onUpdateNote={handleUpdateNote}
            onOpenNote={(id) => {
              setActiveNoteId(id);
              setView('write');
            }}
            onDeleteNote={handleDeleteNote}
            onAddLink={handleAddLink}
          />
        )}

        {view === 'map' && (
          <BrainstormMapView
            projectName={activeProject.name}
            notes={notes}
            links={links}
            categories={categories}
            onMoveNote={handleMoveNote}
            onAddLink={handleAddLink}
            onUpdateLinkLabel={handleUpdateLinkLabel}
            onRemoveLink={handleRemoveLink}
            onQuickCreateNode={handleQuickCreateNode}
            onOpenNote={(id) => {
              setActiveNoteId(id);
              setView('write');
            }}
            onAutoLayout={handleAutoLayout}
            onOpenProjects={() => setProjectsOpen(true)}
            onSaveMapFile={() => {
              exportProjectFile(activeProject);
              showToast(`Mapa "${activeProject.name}" guardado como archivo.`);
            }}
          />
        )}
      </main>

      {/* Mobile bottom navigation bar */}
      {!isFocusMode && (
        <nav
          aria-label="Navegación móvil"
          className="flex h-14 shrink-0 items-center justify-around border-t border-[var(--line)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex min-h-[44px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                }`}
              >
                {item.icon}
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Offline indicator */}
      {!isOnline && (
        <div className="fixed bottom-16 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-amber-700 shadow-md dark:text-amber-400 md:bottom-4">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Sin conexión · Guardado en este dispositivo</span>
        </div>
      )}

      {/* Subtle toast feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-50 rounded-lg bg-[var(--ink)] px-3.5 py-2 text-xs font-medium text-[var(--surface)] shadow-lg md:bottom-6 md:left-6"
        >
          {toast}
        </div>
      )}

      {/* Projects & Maps Manager Modal */}
      <ProjectsModal
        isOpen={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        projects={projects}
        activeProjectId={activeProject.id}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onRenameProject={handleRenameProject}
        onToggleCompleted={handleToggleProjectCompleted}
        onExportProject={(proj) => {
          exportProjectFile(proj);
          showToast(`Mapa "${proj.name}" descargado.`);
        }}
        onImportFile={handleImportBackup}
        onDeleteProject={handleDeleteProject}
      />

      {/* Settings Drawer */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        categories={categories}
        driveUser={driveUser}
        driveAuthNotice={driveAuthNotice}
        isSigningIn={isSigningIn}
        isSyncingAll={isSyncingAll}
        driveDocs={driveDocs}
        onLoadDriveDocs={handleLoadDriveDocs}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPWA={install}
        onUpdateSettings={handleUpdateSettings}
        onToggleAutoSync={handleToggleAutoSync}
        onConnectDrive={handleConnectDrive}
        onDisconnectDrive={handleDisconnectDrive}
        onSyncAllToDrive={handleSyncAllToDrive}
        onDeleteDriveDoc={handleDeleteDriveDoc}
        onAddCategory={handleAddCategory}
        onUpdateCategory={handleUpdateCategory}
        onDeleteCategory={handleDeleteCategory}
        onExportAllWord={handleExportAllWord}
        onExportBackup={() => {
          exportLocalBackup({ projects, activeProjectId: activeProject.id });
          showToast('Respaldo completo descargado.');
        }}
        onImportBackup={handleImportBackup}
        localFolderSupported={localFolderSupported}
        localFolderName={localFolderName}
        localFolderNeedsPermission={localFolderNeedsPermission}
        localLastSavedAt={localLastSavedAt}
        localSaving={localSaving}
        onPickLocalFolder={handlePickLocalFolder}
        onSaveLocalNow={() => handleSaveLocalNow(true)}
        onUnlinkLocalFolder={handleUnlinkLocalFolder}
        onEnableAndroidNotification={async () => {
          const res = await triggerAndroidQuickNoteNotification();
          if (res.ok) {
            showToast('Acceso rápido enviado a las notificaciones.');
          } else {
            showToast(res.reason || 'No se pudo activar la notificación.');
          }
        }}
      />

      {/* Global Quick Note Modal (opened via /?quick=1, notification, or Ctrl+Alt+N) */}
      <QuickNoteModal
        isOpen={quickNoteOpen}
        onClose={() => setQuickNoteOpen(false)}
        categories={categories}
        settings={settings}
        onSave={handleCaptureIdea}
      />

      {/* Explicit confirmation dialog */}
      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}
