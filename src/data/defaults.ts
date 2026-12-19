import type { AppSettings, Category, Note, NoteLink } from '../types';

export const CATEGORY_SWATCHES: { name: string; hex: string }[] = [
  { name: 'Cobalto', hex: '#254EDB' },
  { name: 'Esmeralda', hex: '#0F766E' },
  { name: 'Ámbar', hex: '#B45309' },
  { name: 'Ciruela', hex: '#7C3AED' },
  { name: 'Rosa', hex: '#BE123C' },
  { name: 'Pizarra', hex: '#475569' },
  { name: 'Océano', hex: '#0369A1' },
  { name: 'Oliva', hex: '#4D7C0F' },
];

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-none', name: 'General', color: '#64748B' },
  { id: 'cat-ideas', name: 'Ideas', color: '#B45309' },
  { id: 'cat-writing', name: 'Escritura', color: '#0F766E' },
  { id: 'cat-projects', name: 'Proyectos', color: '#254EDB' },
  { id: 'cat-research', name: 'Investigación', color: '#7C3AED' },
  { id: 'cat-personal', name: 'Personal', color: '#BE123C' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'paper',
  font: 'lora',
  fontSize: 'md',
  spellCheck: false,
  spellLang: 'es',
  autoSyncDrive: false,
  driveAutoSyncConfirmed: false,
  localAutoSaveEnabled: false,
  localAutoSaveIntervalSec: 30,
  showWordCount: true,
};

const now = Date.now();

// Local-only starter notes (never marked as synced with Google Drive)
export const STARTER_NOTES: Note[] = [
  {
    id: 'note-welcome',
    title: 'Bienvenido a Sinapsis',
    content: `Sinapsis es un espacio tranquilo para escribir, capturar ideas rápidas y descubrir cómo se conectan entre sí.

# Cómo sacar el máximo provecho

- Escribe sin distracciones activando el modo Foco desde la barra superior o presionando Escape para volver.
- Anota pensamientos breves en Ideas rápidas antes de que se escapen y conviértelos en documentos cuando crezcan.
- Abre el Mapa mental para arrastrar tus notas y trazar sinapsis entre ideas relacionadas.
- Desde el pequeño engranaje puedes cambiar el fondo (Claro, Papel cálido u Oscuro), elegir tu tipografía, activar el corrector ortográfico cuando lo necesites y configurar la sincronización con Documentos de Google Drive.

Cuando termines un texto, puedes exportarlo directamente a un archivo Word (.docx) listo para compartir.`,
    kind: 'document',
    categoryId: 'cat-writing',
    pinned: true,
    createdAt: now - 3600 * 1000 * 5,
    updatedAt: now - 3600 * 1000 * 2,
    x: 420,
    y: 220,
    syncState: 'local',
  },
  {
    id: 'note-idea-1',
    title: 'Estructura del próximo capítulo',
    content: 'Comenzar con una pregunta concreta que conecte la experiencia cotidiana con el concepto central del ensayo. Cerrar con un ejemplo breve y memorable.',
    kind: 'idea',
    categoryId: 'cat-ideas',
    createdAt: now - 3600 * 1000 * 4,
    updatedAt: now - 3600 * 1000 * 3,
    x: 160,
    y: 120,
    syncState: 'local',
  },
  {
    id: 'note-idea-2',
    title: 'Referencias para investigar',
    content: 'Revisar notas sobre memoria asociativa, escritura en papel y hábitos de concentración profunda sin interrupciones.',
    kind: 'idea',
    categoryId: 'cat-research',
    createdAt: now - 3600 * 1000 * 3,
    updatedAt: now - 3600 * 1000 * 1,
    x: 700,
    y: 130,
    syncState: 'local',
  },
  {
    id: 'note-idea-3',
    title: 'Guía rápida para llevar a Android',
    content: 'Instalar Sinapsis desde el navegador en Android para abrirla a pantalla completa como una aplicación nativa y trabajar incluso sin conexión.',
    kind: 'idea',
    categoryId: 'cat-projects',
    createdAt: now - 3600 * 1000 * 2,
    updatedAt: now - 3600 * 1000 * 1,
    x: 430,
    y: 430,
    syncState: 'local',
  },
];

export const STARTER_LINKS: NoteLink[] = [
  {
    id: 'link-1',
    fromId: 'note-welcome',
    toId: 'note-idea-1',
    label: 'inspira',
  },
  {
    id: 'link-2',
    fromId: 'note-welcome',
    toId: 'note-idea-2',
    label: 'sustenta',
  },
  {
    id: 'link-3',
    fromId: 'note-welcome',
    toId: 'note-idea-3',
    label: 'extiende',
  },
];
