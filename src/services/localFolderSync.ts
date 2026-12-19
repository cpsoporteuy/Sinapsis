import type { Category, Note, NoteLink } from '../types';

const DB_NAME = 'sinapsis_local_fs';
const STORE_NAME = 'handles';
const KEY_FOLDER = 'autosave_folder';

export interface LocalFolderStatus {
  supported: boolean;
  folderName: string | null;
  permission: 'granted' | 'prompt' | 'denied' | 'none';
}

export function isLocalFolderSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveFolderHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(handle, KEY_FOLDER);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadFolderHandle(): Promise<FileSystemDirectoryHandle | null> {
  if (!isLocalFolderSupported()) return null;
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY_FOLDER);
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearFolderHandle(): Promise<void> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY_FOLDER);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanly
  }
}

export async function pickLocalFolder(): Promise<FileSystemDirectoryHandle | null> {
  if (!isLocalFolderSupported()) return null;
  const picker = (window as unknown as {
    showDirectoryPicker: (options?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  const handle = await picker({ mode: 'readwrite', id: 'sinapsis-autosave' });
  await saveFolderHandle(handle);
  return handle;
}

export async function queryFolderPermission(
  handle: FileSystemDirectoryHandle,
  requestIfPrompt = false
): Promise<'granted' | 'prompt' | 'denied'> {
  const permHandle = handle as unknown as {
    queryPermission?: (desc: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
    requestPermission?: (desc: { mode: 'readwrite' }) => Promise<'granted' | 'prompt' | 'denied'>;
  };
  const current = permHandle.queryPermission
    ? await permHandle.queryPermission({ mode: 'readwrite' })
    : 'granted';
  if (current === 'granted' || !requestIfPrompt) return current;
  return permHandle.requestPermission
    ? await permHandle.requestPermission({ mode: 'readwrite' })
    : 'denied';
}

function sanitizeFileName(name: string, fallback: string): string {
  return (
    name
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 48) || fallback
  );
}

function noteToMarkdown(note: Note, categoryName: string, relatedTitles: string[]): string {
  const updated = new Date(note.updatedAt).toLocaleString('es-ES');
  const lines = [
    `# ${note.title || 'Sin título'}`,
    '',
    `Categoría: ${categoryName} | Tipo: ${note.kind === 'idea' ? 'Idea rápida' : 'Documento'} | Actualizado: ${updated}`,
    '',
    note.content,
  ];
  if (relatedTitles.length > 0) {
    lines.push('', '---', '', '## Ideas relacionadas', ...relatedTitles.map((t) => `- ${t}`));
  }
  return lines.join('\n');
}

export async function writeAllToLocalFolder(
  handle: FileSystemDirectoryHandle,
  projects: import('../types').Project[],
  activeProjectId: string
): Promise<{ savedCount: number; savedAt: number }> {
  const perm = await queryFolderPermission(handle, false);
  if (perm !== 'granted') {
    throw new Error('PERMISSION_REQUIRED');
  }

  // 1. Write full multi-project JSON backup file
  const backupFileHandle = await handle.getFileHandle('sinapsis-respaldo.json', { create: true });
  const backupWritable = await backupFileHandle.createWritable();
  await backupWritable.write(
    JSON.stringify(
      {
        app: 'Sinapsis',
        type: 'workspace',
        version: 2,
        savedAt: new Date().toISOString(),
        activeProjectId,
        projects,
      },
      null,
      2
    )
  );
  await backupWritable.close();

  // 2. Write each project into its own subfolder so projects never mix on disk
  let totalNotes = 0;
  for (const project of projects) {
    const folderSlug = sanitizeFileName(project.name, project.id);
    const projectDir = await handle.getDirectoryHandle(folderSlug, { create: true });
    const categoryMap = new Map(project.categories.map((c) => [c.id, c.name]));

    for (const note of project.notes) {
      totalNotes += 1;
      const slug = sanitizeFileName(note.title, note.id);
      const shortId = note.id.slice(-5);
      const fileName = `${slug}-${shortId}.md`;
      const relatedIds = project.links
        .filter((l) => l.fromId === note.id || l.toId === note.id)
        .map((l) => (l.fromId === note.id ? l.toId : l.fromId));
      const relatedTitles = project.notes
        .filter((n) => relatedIds.includes(n.id))
        .map((n) => n.title || 'Sin título');
      const md = noteToMarkdown(note, categoryMap.get(note.categoryId) || 'General', relatedTitles);

      const fileHandle = await projectDir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(md);
      await writable.close();
    }
  }

  return { savedCount: totalNotes, savedAt: Date.now() };
}
