export type ThemeMode = 'light' | 'paper' | 'dark';

export type WritingFont = 'lora' | 'source' | 'sans';

export type WritingFontSize = 'sm' | 'md' | 'lg';

export type WorkspaceView = 'write' | 'ideas' | 'map';

export type NoteKind = 'document' | 'idea';

export type SyncState = 'local' | 'pending' | 'syncing' | 'synced' | 'error';

export interface Category {
  id: string;
  name: string;
  color: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  kind: NoteKind;
  categoryId: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
  // Position on the brainstorm synapse canvas
  x: number;
  y: number;
  // Real Google Drive document linkage (undefined until actually synced)
  driveFileId?: string;
  driveWebUrl?: string;
  driveSyncedAt?: number;
  syncState?: SyncState;
}

export interface NoteLink {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
}

export interface Project {
  id: string;
  name: string;
  notes: Note[];
  links: NoteLink[];
  categories: Category[];
  activeNoteId?: string | null;
  completed?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: ThemeMode;
  font: WritingFont;
  fontSize: WritingFontSize;
  spellCheck: boolean;
  spellLang: string;
  autoSyncDrive: boolean;
  driveAutoSyncConfirmed: boolean;
  driveFolderId?: string;
  localAutoSaveEnabled: boolean;
  localAutoSaveIntervalSec: number;
  showWordCount: boolean;
}

export interface ConfirmationState {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}

export interface DriveDocItem {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}
