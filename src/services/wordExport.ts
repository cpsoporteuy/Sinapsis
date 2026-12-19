import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type { Category, Note } from '../types';

function sanitizeFileName(name: string): string {
  return (
    name
      .trim()
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'nota-sinapsis'
  );
}

function buildContentParagraphs(content: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  const lines = content.split('\n');

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === '') {
      paragraphs.push(new Paragraph({ spacing: { after: 120 } }));
      continue;
    }

    if (trimmed.startsWith('### ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.slice(4),
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 220, after: 100 },
        })
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.slice(3),
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 260, after: 120 },
        })
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({
          text: trimmed.slice(2),
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 280, after: 140 },
        })
      );
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 90, line: 340 },
          children: [
            new TextRun({
              text: trimmed.slice(2),
              font: 'Georgia',
              size: 22,
              color: '1E242B',
            }),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith('> ')) {
      paragraphs.push(
        new Paragraph({
          indent: { left: 420 },
          spacing: { before: 120, after: 140, line: 340 },
          children: [
            new TextRun({
              text: trimmed.slice(2),
              italics: true,
              font: 'Georgia',
              size: 22,
              color: '4E5663',
            }),
          ],
        })
      );
      continue;
    }

    paragraphs.push(
      new Paragraph({
        spacing: { after: 140, line: 360 },
        children: [
          new TextRun({
            text: rawLine,
            font: 'Georgia',
            size: 23,
            color: '171A1F',
          }),
        ],
      })
    );
  }

  return paragraphs;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportNoteToWord(
  note: Note,
  category: Category | undefined,
  relatedNotes: Note[]
): Promise<void> {
  const dateLabel = new Date(note.updatedAt).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: note.title || 'Sin título',
          bold: true,
          font: 'Georgia',
          size: 40,
          color: '111827',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 280 },
      border: {
        bottom: {
          color: 'E2E8F0',
          style: BorderStyle.SINGLE,
          size: 6,
          space: 10,
        },
      },
      children: [
        new TextRun({
          text: `${category?.name || 'General'}  ·  ${note.kind === 'idea' ? 'Idea rápida' : 'Documento'}  ·  ${dateLabel}`,
          font: 'Calibri',
          size: 19,
          color: '64748B',
        }),
      ],
    }),
    ...buildContentParagraphs(note.content),
  ];

  if (relatedNotes.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 340, after: 120 },
        border: {
          top: {
            color: 'E2E8F0',
            style: BorderStyle.SINGLE,
            size: 6,
            space: 10,
          },
        },
        children: [
          new TextRun({
            text: 'Ideas relacionadas',
            bold: true,
            font: 'Calibri',
            size: 22,
            color: '334155',
          }),
        ],
      })
    );
    for (const rel of relatedNotes) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: rel.title || 'Sin título',
              font: 'Calibri',
              size: 21,
              color: '475569',
            }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Sinapsis',
    title: note.title || 'Nota de Sinapsis',
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFileName(note.title || 'sinapsis')}.docx`);
}

export async function exportAllToWord(
  notes: Note[],
  categories: Category[]
): Promise<void> {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: 'Cuaderno Sinapsis',
          bold: true,
          font: 'Georgia',
          size: 48,
          color: '182B56',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 380 },
      border: {
        bottom: {
          color: 'CBD5E1',
          style: BorderStyle.SINGLE,
          size: 8,
          space: 12,
        },
      },
      children: [
        new TextRun({
          text: `${notes.length} notas exportadas el ${new Date().toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}`,
          font: 'Calibri',
          size: 20,
          color: '64748B',
        }),
      ],
    }),
  ];

  notes.forEach((note, index) => {
    const cat = categoryMap.get(note.categoryId);
    children.push(
      new Paragraph({
        spacing: { before: index === 0 ? 120 : 420, after: 80 },
        children: [
          new TextRun({
            text: note.title || 'Sin título',
            bold: true,
            font: 'Georgia',
            size: 32,
            color: '111827',
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: `${cat?.name || 'General'}  ·  ${note.kind === 'idea' ? 'Idea rápida' : 'Documento'}`,
            font: 'Calibri',
            size: 18,
            color: '64748B',
          }),
        ],
      }),
      ...buildContentParagraphs(note.content)
    );
  });

  const doc = new Document({
    creator: 'Sinapsis',
    title: 'Cuaderno Sinapsis',
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `sinapsis-cuaderno-${new Date().toISOString().slice(0, 10)}.docx`);
}
