import React, { useRef, useState } from 'react';
import {
  Bell,
  Cloud,
  Download,
  ExternalLink,
  FileDown,
  FolderOpen,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CATEGORY_SWATCHES } from '../data/defaults';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { AppSettings, Category, DriveDocItem, ThemeMode, WritingFont, WritingFontSize } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  categories: Category[];
  driveUser: User | null;
  driveAuthNotice: string | null;
  isSigningIn: boolean;
  isSyncingAll: boolean;
  driveDocs: DriveDocItem[];
  onLoadDriveDocs: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallPWA: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleAutoSync: (nextEnabled: boolean) => void;
  onConnectDrive: () => void;
  onDisconnectDrive: () => void;
  onSyncAllToDrive: () => void;
  onDeleteDriveDoc: (doc: DriveDocItem) => void;
  onAddCategory: (name: string, color: string) => void;
  onUpdateCategory: (id: string, patch: Partial<Category>) => void;
  onDeleteCategory: (id: string) => void;
  onExportAllWord: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  localFolderSupported: boolean;
  localFolderName: string | null;
  localFolderNeedsPermission: boolean;
  localLastSavedAt: number | null;
  localSaving: boolean;
  onPickLocalFolder: () => void;
  onSaveLocalNow: () => void;
  onUnlinkLocalFolder: () => void;
  onEnableAndroidNotification: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  categories,
  driveUser,
  driveAuthNotice,
  isSigningIn,
  isSyncingAll,
  driveDocs,
  onLoadDriveDocs,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallPWA,
  onUpdateSettings,
  onToggleAutoSync,
  onConnectDrive,
  onDisconnectDrive,
  onSyncAllToDrive,
  onDeleteDriveDoc,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onExportAllWord,
  onExportBackup,
  onImportBackup,
  localFolderSupported,
  localFolderName,
  localFolderNeedsPermission,
  localLastSavedAt,
  localSaving,
  onPickLocalFolder,
  onSaveLocalNow,
  onUnlinkLocalFolder,
  onEnableAndroidNotification,
}) => {
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_SWATCHES[0].hex);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const themes: { id: ThemeMode; label: string; preview: string }[] = [
    { id: 'light', label: 'Claro', preview: 'bg-[#f7f8fa] border-[#e4e7ec]' },
    { id: 'paper', label: 'Papel cálido', preview: 'bg-[#f4efe6] border-[#d6ccba]' },
    { id: 'dark', label: 'Oscuro', preview: 'bg-[#181b21] border-[#373d4a]' },
  ];

  const fonts: { id: WritingFont; label: string; sampleClass: string }[] = [
    { id: 'lora', label: 'Lora', sampleClass: 'font-writing-lora' },
    { id: 'source', label: 'Source Serif', sampleClass: 'font-writing-source' },
    { id: 'sans', label: 'Jakarta Sans', sampleClass: 'font-writing-sans' },
  ];

  const sizes: { id: WritingFontSize; label: string }[] = [
    { id: 'sm', label: 'Compacto' },
    { id: 'md', label: 'Normal' },
    { id: 'lg', label: 'Amplio' },
  ];

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onAddCategory(newCatName.trim(), newCatColor);
    setNewCatName('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[460px] flex-col border-l border-[var(--line)] bg-[var(--surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
          <h2 id="settings-modal-title" className="text-base font-semibold text-[var(--ink)]">
            Configuración
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors"
            aria-label="Cerrar configuración"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 divide-y divide-[var(--line)] overflow-y-auto px-6">
          {/* 1. Theme & Writing background */}
          <section className="py-5">
            <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Fondo de escritura</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {themes.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`flex flex-col items-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--line)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span className={`h-6 w-full rounded border ${t.preview}`} />
                    <span className="whitespace-nowrap">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Writing font & size */}
          <section className="py-5">
            <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Tipografía</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {fonts.map((f) => {
                const active = settings.font === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onUpdateSettings({ font: f.id })}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-2 py-2 text-xs transition-colors ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--line)] text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span className={`${f.sampleClass} text-base font-medium`}>Aa</span>
                    <span className="mt-0.5 whitespace-nowrap text-[11px]">{f.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] p-1">
              {sizes.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: s.id })}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    settings.fontSize === s.id
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 py-1">
              <span className="text-sm text-[var(--ink)]">Mostrar contador de palabras</span>
              <input
                type="checkbox"
                checked={settings.showWordCount}
                onChange={(e) => onUpdateSettings({ showWordCount: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>
          </section>

          {/* 3. Optional Spellcheck */}
          <section className="py-5">
            <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Corrector ortográfico</h3>
            <label className="mt-3 flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[var(--ink)]">Activar corrector al escribir</p>
                <p className="text-xs text-[var(--ink-muted)]">Subraya posibles errores usando el diccionario del navegador.</p>
              </div>
              <input
                type="checkbox"
                checked={settings.spellCheck}
                onChange={(e) => onUpdateSettings({ spellCheck: e.target.checked })}
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
            </label>
            {settings.spellCheck && (
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--ink-secondary)]">Idioma</span>
                <select
                  value={settings.spellLang}
                  onChange={(e) => onUpdateSettings({ spellLang: e.target.value })}
                  className="h-9 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)] focus:outline-none"
                >
                  <option value="es">Español</option>
                  <option value="en">Inglés</option>
                  <option value="pt">Portugués</option>
                  <option value="fr">Francés</option>
                </select>
              </div>
            )}
          </section>

          {/* 4. Google Drive / Docs sync */}
          <section className="py-5">
            <div className="flex items-center gap-2">
              <Cloud className="h-4 w-4 text-[var(--accent)]" />
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">
                Documentos de Google Drive
              </h3>
            </div>

            {!driveUser ? (
              <div className="mt-3 space-y-3">
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  Conecta tu cuenta de Google para crear y guardar tus notas directamente como documentos en una carpeta llamada <strong className="font-medium text-[var(--ink-secondary)]">Sinapsis</strong> en tu Google Drive. Solo se accede a los archivos que crea la aplicación.
                </p>
                <GoogleSignInButton
                  onClick={onConnectDrive}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Conectando...' : 'Sign in with Google'}
                />
                {driveAuthNotice && (
                  <p className="text-xs text-rose-600">{driveAuthNotice}</p>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">
                      {driveUser.displayName || driveUser.email}
                    </p>
                    <p className="truncate text-xs text-[var(--ink-muted)]">{driveUser.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onDisconnectDrive}
                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--line)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Desconectar</span>
                  </button>
                </div>

                <label className="flex cursor-pointer items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[var(--ink)]">Guardar automáticamente en Drive</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Actualiza tus documentos en Google Drive unos segundos después de escribir.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoSyncDrive}
                    onChange={(e) => onToggleAutoSync(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onSyncAllToDrive}
                    disabled={isSyncingAll}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60 transition-colors"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncingAll ? 'animate-spin' : ''}`} />
                    <span>{isSyncingAll ? 'Sincronizando...' : 'Sincronizar notas'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLoadDriveDocs}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  >
                    <span>Ver carpeta en Drive</span>
                  </button>
                </div>

                {driveDocs.length > 0 && (
                  <div className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-2">
                    {driveDocs.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between gap-2 py-2">
                        <a
                          href={doc.webViewLink || `https://docs.google.com/document/d/${doc.id}/edit`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                        >
                          <span className="truncate">{doc.name}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeleteDriveDoc(doc)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                          title="Eliminar de Google Drive"
                          aria-label="Eliminar de Google Drive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. Color Categories */}
          <section className="py-5">
            <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Categorías con colores</h3>
            <div className="mt-3 space-y-2">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cat.color}
                    onChange={(e) => onUpdateCategory(cat.id, { color: e.target.value })}
                    aria-label={`Color de ${cat.name}`}
                    className="h-8 w-8 shrink-0 cursor-pointer rounded border border-[var(--line)] bg-transparent p-0.5"
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) => onUpdateCategory(cat.id, { name: e.target.value })}
                    className="h-8 min-w-0 flex-1 rounded-md bg-[var(--surface-muted)] px-2.5 text-xs font-medium text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25"
                  />
                  {categories.length > 1 && cat.id !== 'cat-none' && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-rose-500/10 hover:text-rose-600"
                      title="Eliminar categoría"
                      aria-label="Eliminar categoría"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="mt-4 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="Nueva categoría..."
                  className="h-9 flex-1 rounded-lg border border-[var(--line)] bg-transparent px-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={!newCatName.trim()}
                  className="flex h-9 items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--line)] disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Crear</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {CATEGORY_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setNewCatColor(swatch.hex)}
                    title={swatch.name}
                    aria-label={swatch.name}
                    className={`h-5 w-5 rounded-full transition-transform ${
                      newCatColor === swatch.hex ? 'scale-110 ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]' : ''
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            </form>
          </section>

          {/* 5.5. Automatic Local Folder Saving */}
          <section className="py-5">
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-[var(--ink-secondary)]" />
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Carpeta local automática</h3>
            </div>

            {!localFolderSupported ? (
              <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                Este navegador no permite guardar directo en una carpeta del disco. Usa Chrome o Edge en escritorio, o descarga un respaldo JSON abajo.
              </p>
            ) : !localFolderName ? (
              <div className="mt-3 space-y-2.5">
                <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                  Elige una carpeta en tu equipo para guardar automáticamente tus notas como archivos <strong className="font-medium text-[var(--ink-secondary)]">.md</strong> y un respaldo JSON cada cierto tiempo.
                </p>
                <button
                  type="button"
                  onClick={onPickLocalFolder}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>Elegir carpeta local</span>
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--ink)]">{localFolderName}</p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {localFolderNeedsPermission
                        ? 'Requiere confirmar permiso para guardar'
                        : localLastSavedAt
                        ? `Último guardado: ${new Date(localLastSavedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                        : 'Lista para guardar'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onUnlinkLocalFolder}
                    className="shrink-0 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]"
                  >
                    Desvincular
                  </button>
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--ink)]">Guardar automáticamente si hay cambios</span>
                  <input
                    type="checkbox"
                    checked={settings.localAutoSaveEnabled}
                    onChange={(e) => onUpdateSettings({ localAutoSaveEnabled: e.target.checked })}
                    className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                </label>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--ink-secondary)]">Intervalo</span>
                  <select
                    value={settings.localAutoSaveIntervalSec}
                    onChange={(e) =>
                      onUpdateSettings({ localAutoSaveIntervalSec: Number(e.target.value) })
                    }
                    className="h-9 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-xs text-[var(--ink)] focus:outline-none"
                  >
                    <option value={15}>Cada 15 segundos</option>
                    <option value={30}>Cada 30 segundos</option>
                    <option value={60}>Cada 1 minuto</option>
                    <option value={300}>Cada 5 minutos</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onSaveLocalNow}
                    disabled={localSaving}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{localSaving ? 'Guardando...' : localFolderNeedsPermission ? 'Permitir y guardar' : 'Guardar ahora'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onPickLocalFolder}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
                  >
                    <span>Cambiar carpeta</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 6. Export & Backup */}
          <section className="py-5">
            <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">Exportación y respaldo</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportAllWord}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Todo a Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={onExportBackup}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Respaldo JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Importar</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackup(file);
                  e.target.value = '';
                }}
              />
            </div>
          </section>

          {/* 7. Android & Installable App */}
          <section className="py-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[var(--ink-secondary)]" />
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">App en Android y acceso rápido</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
              Sinapsis funciona sin conexión como app instalable en Android e incluye acceso directo para notas rápidas desde la barra de notificaciones o pantalla de inicio.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isInstalled ? (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Sinapsis ya está instalada en este dispositivo.
                </span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={onInstallPWA}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--accent-hover)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Instalar Sinapsis</span>
                </button>
              ) : isIOS ? (
                <span className="text-xs text-[var(--ink-secondary)]">
                  En Safari, toca <strong>Compartir</strong> y elige <strong>Añadir a pantalla de inicio</strong>.
                </span>
              ) : null}

              <button
                type="button"
                onClick={onEnableAndroidNotification}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
              >
                <Bell className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>Acceso en notificaciones</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAndroidGuide((v) => !v)}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 text-xs font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]"
              >
                <span>Widget y Android nativo</span>
              </button>
            </div>
            {showAndroidGuide && (
              <div className="mt-3 space-y-1.5 border-t border-[var(--line)] pt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                <p>1. <strong className="text-[var(--ink-secondary)]">Acceso tipo widget en Android:</strong> instala Sinapsis desde Chrome, mantén presionado su ícono y arrastra <strong className="text-[var(--ink-secondary)]">Nota rápida</strong> a tu pantalla de inicio.</p>
                <p>2. <strong className="text-[var(--ink-secondary)]">Barra de notificaciones:</strong> pulsa <strong className="text-[var(--ink-secondary)]">Acceso en notificaciones</strong> arriba para fijar un aviso que abre directo la nota rápida.</p>
                <p>3. <strong className="text-[var(--ink-secondary)]">App Android nativa (APK):</strong> al empaquetar con Capacitor/Android Studio puedes exponer un widget nativo o mosaico en Ajustes rápidos apuntando a <code className="text-[var(--ink-secondary)]">/?quick=1</code>.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
