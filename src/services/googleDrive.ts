import type { Category, DriveDocItem, Note } from '../types';

export class DriveAuthError extends Error {
  constructor(message = 'La sesión de Google Drive venció. Vuelve a conectar tu cuenta.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function noteToGoogleDocHtml(note: Note, category: Category | undefined, relatedNotes: Note[]): string {
  const lines = note.content.split('\n');
  const bodyParts: string[] = [];

  bodyParts.push(`<h1 style="font-family:Georgia,serif;color:#171a1f;margin-bottom:6px;">${escapeHtml(note.title || 'Sin título')}</h1>`);

  const metaParts: string[] = [];
  if (category) metaParts.push(escapeHtml(category.name));
  metaParts.push(note.kind === 'idea' ? 'Idea rápida' : 'Documento');
  metaParts.push(
    new Date(note.updatedAt).toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );
  bodyParts.push(`<p style="color:#64748b;font-size:10pt;margin-top:0;margin-bottom:18px;">${metaParts.join(' · ')}</p>`);

  let inList = false;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        bodyParts.push('<ul style="font-family:Georgia,serif;line-height:1.6;">');
        inList = true;
      }
      bodyParts.push(`<li>${escapeHtml(trimmed.slice(2))}</li>`);
      continue;
    }
    if (inList) {
      bodyParts.push('</ul>');
      inList = false;
    }
    if (trimmed === '') {
      bodyParts.push('<p style="margin:6px 0;">&nbsp;</p>');
    } else if (trimmed.startsWith('### ')) {
      bodyParts.push(`<h3 style="font-family:Georgia,serif;color:#1f2937;margin-top:16px;">${escapeHtml(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      bodyParts.push(`<h2 style="font-family:Georgia,serif;color:#1f2937;margin-top:18px;">${escapeHtml(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      bodyParts.push(`<h2 style="font-family:Georgia,serif;color:#111827;margin-top:20px;">${escapeHtml(trimmed.slice(2))}</h2>`);
    } else if (trimmed.startsWith('> ')) {
      bodyParts.push(`<blockquote style="color:#475569;font-style:italic;margin:10px 18px;">${escapeHtml(trimmed.slice(2))}</blockquote>`);
    } else {
      bodyParts.push(`<p style="font-family:Georgia,serif;line-height:1.65;color:#171a1f;">${escapeHtml(rawLine)}</p>`);
    }
  }
  if (inList) {
    bodyParts.push('</ul>');
  }

  if (relatedNotes.length > 0) {
    bodyParts.push('<hr style="margin:24px 0 12px 0;border:none;border-top:1px solid #cbd5e1;" />');
    bodyParts.push('<h3 style="font-family:Arial,sans-serif;color:#334155;font-size:11pt;">Ideas relacionadas en Sinapsis</h3>');
    bodyParts.push('<ul style="font-family:Arial,sans-serif;color:#475569;font-size:10pt;">');
    for (const rel of relatedNotes) {
      bodyParts.push(`<li>${escapeHtml(rel.title || 'Sin título')}</li>`);
    }
    bodyParts.push('</ul>');
  }

  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" /></head><body>${bodyParts.join('\n')}</body></html>`;
}

async function checkedFetch(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Error de Google Drive (${res.status}): ${errText.slice(0, 180) || res.statusText}`);
  }
  return res;
}

export async function ensureSinapsisFolder(accessToken: string, existingFolderId?: string): Promise<string> {
  if (existingFolderId) {
    try {
      const checkRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(existingFolderId)}?fields=id,trashed`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (checkRes.status === 401) throw new DriveAuthError();
      if (checkRes.ok) {
        const meta = await checkRes.json();
        if (!meta.trashed) return meta.id;
      }
    } catch (err) {
      if (err instanceof DriveAuthError) throw err;
    }
  }

  const query = encodeURIComponent("name = 'Sinapsis' and mimeType = 'application/vnd.google-apps.folder' and trashed = false");
  const listRes = await checkedFetch(`https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const listData = await listRes.json();
  if (Array.isArray(listData.files) && listData.files.length > 0) {
    return listData.files[0].id as string;
  }

  const createRes = await checkedFetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Sinapsis',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = await createRes.json();
  return created.id as string;
}

function buildMultipartBody(metadata: Record<string, unknown>, html: string, boundary: string): string {
  return [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    '',
    html,
    `--${boundary}--`,
  ].join('\r\n');
}

export async function upsertGoogleDoc(
  accessToken: string,
  note: Note,
  category: Category | undefined,
  relatedNotes: Note[],
  folderId: string
): Promise<{ fileId: string; webViewLink?: string; syncedAt: number }> {
  const docTitle = (note.title || 'Nota sin título').trim();
  const html = noteToGoogleDocHtml(note, category, relatedNotes);
  const boundary = `sinapsis_boundary_${Date.now().toString(36)}`;

  if (note.driveFileId) {
    const body = buildMultipartBody(
      {
        name: docTitle,
        mimeType: 'application/vnd.google-apps.document',
      },
      html,
      boundary
    );
    const updateRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(note.driveFileId)}?uploadType=multipart&fields=id,webViewLink`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      }
    );
    if (updateRes.status === 401) throw new DriveAuthError();
    if (updateRes.ok) {
      const updated = await updateRes.json();
      return {
        fileId: updated.id as string,
        webViewLink: updated.webViewLink as string | undefined,
        syncedAt: Date.now(),
      };
    }
    // If file was deleted on Drive (404), fall through to recreate it
    if (updateRes.status !== 404) {
      const errText = await updateRes.text().catch(() => '');
      throw new Error(`No se pudo actualizar el documento (${updateRes.status}): ${errText.slice(0, 160)}`);
    }
  }

  const body = buildMultipartBody(
    {
      name: docTitle,
      mimeType: 'application/vnd.google-apps.document',
      parents: [folderId],
    },
    html,
    boundary
  );

  const createRes = await checkedFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  const created = await createRes.json();
  return {
    fileId: created.id as string,
    webViewLink: created.webViewLink as string | undefined,
    syncedAt: Date.now(),
  };
}

export async function listSinapsisDocs(accessToken: string, folderId: string): Promise<DriveDocItem[]> {
  const query = encodeURIComponent(
    `'${folderId}' in parents and mimeType = 'application/vnd.google-apps.document' and trashed = false`
  );
  const res = await checkedFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime desc&pageSize=30&fields=files(id,name,modifiedTime,webViewLink)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const data = await res.json();
  return Array.isArray(data.files) ? (data.files as DriveDocItem[]) : [];
}

export async function deleteGoogleDoc(accessToken: string, fileId: string): Promise<void> {
  await checkedFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
