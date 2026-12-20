export interface DictionarySense {
  number?: string;
  grammar?: string;
  domain?: string;
  definition: string;
  example?: string;
  synonyms?: string[];
  antonyms?: string[];
  note?: string;
}

export interface DictionaryResult {
  status: 'loading' | 'ok' | 'not_found' | 'error' | 'unavailable';
  source: string;
  word: string;
  etymology?: string;
  attribution?: string;
  senses: DictionarySense[];
  synonyms: string[];
  antonyms: string[];
  url: string;
  synUrl?: string;
  note?: string;
}

export interface BibliographicReference {
  id: string;
  title: string;
  authors?: string;
  venue?: string;
  year?: string;
  snippet?: string;
  sourceLabel: string;
  url: string;
  kind: 'encyclopedia' | 'academic' | 'book';
}

export interface ReferenceLinks {
  rae: string;
  larousse: string;
  larousseSynonyms: string;
  dpd: string;
  fundeu: string;
  dialnet: string;
  scholar: string;
  scielo: string;
}

export interface LookupBundle {
  term: string;
  rae: DictionaryResult;
  larousse: DictionaryResult;
  wiktionary: DictionaryResult;
  synonyms: { word: string; sources: string[] }[];
  antonyms: { word: string; sources: string[] }[];
  references: BibliographicReference[];
  referencesLoading: boolean;
  links: ReferenceLinks;
}

export function safeHttpUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeLookupTerm(raw: string): string {
  return raw
    .trim()
    .replace(/^[\s"'«»“”‘’¿¡(.,;:!?()[\]{}]+|[\s"'«»“”‘’.,;:!?()[\]{}]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 80);
}

export function buildReferenceLinks(term: string): ReferenceLinks {
  const encoded = encodeURIComponent(term.trim());
  const lowerEncoded = encodeURIComponent(term.trim().toLowerCase());
  return {
    rae: `https://dle.rae.es/${lowerEncoded}`,
    larousse: `https://www.diccionarios.com/diccionario/espanol/${lowerEncoded}`,
    larousseSynonyms: `https://www.diccionarios.com/diccionario/sinonimos-antonimos/${lowerEncoded}`,
    dpd: `https://www.rae.es/dpd/${lowerEncoded}`,
    fundeu: `https://www.fundeu.es/?s=${encoded}`,
    dialnet: `https://dialnet.unirioja.es/buscar/documentos?querysDismax.DOCUMENTAL_TODO=${encoded}`,
    scholar: `https://scholar.google.es/scholar?q=${encoded}`,
    scielo: `https://search.scielo.org/?lang=es&q=${encoded}`,
  };
}

function dedupeTerms(entries: { word: string; source: string }[]): { word: string; sources: string[] }[] {
  const map = new Map<string, { word: string; sources: Set<string> }>();
  for (const item of entries) {
    const clean = item.word.trim().replace(/[.,;:]+$/, '');
    if (!clean || clean.length > 48) continue;
    const key = clean.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.sources.add(item.source);
    } else {
      map.set(key, { word: clean, sources: new Set([item.source]) });
    }
  }
  return Array.from(map.values()).map((entry) => ({
    word: entry.word,
    sources: Array.from(entry.sources),
  }));
}

interface RaeApiSense {
  raw?: string;
  meaning_number?: number;
  sub_meaning?: string;
  category_labels?: string[];
  description?: string;
  usage_notes?: string[];
  examples?: string[];
  synonyms?: string[] | null;
  antonyms?: string[] | null;
}

interface RaeApiPayload {
  word?: string;
  meanings?: {
    lemma?: string;
    origin?: { raw?: string };
    notes?: string[];
    senses?: RaeApiSense[];
  }[];
}

function mapRaePayload(data: RaeApiPayload, fallbackTerm: string, url: string): DictionaryResult {
  const meanings = Array.isArray(data.meanings) ? data.meanings : [];
  const primary = meanings[0];
  const senses: DictionarySense[] = [];
  const synonyms: string[] = [];
  const antonyms: string[] = [];

  for (const meaning of meanings) {
    for (const s of meaning.senses || []) {
      const def = (s.description || s.raw || '').trim();
      if (!def) continue;
      const numLabel = s.meaning_number
        ? `${s.meaning_number}${s.sub_meaning ? `.${s.sub_meaning}` : ''}`
        : undefined;
      const synList = Array.isArray(s.synonyms) ? s.synonyms.filter(Boolean) : [];
      const antList = Array.isArray(s.antonyms) ? s.antonyms.filter(Boolean) : [];
      synonyms.push(...synList);
      antonyms.push(...antList);

      senses.push({
        number: numLabel,
        grammar: s.category_labels?.join(', '),
        definition: def,
        example: s.examples?.[0],
        synonyms: synList,
        antonyms: antList,
        note: s.usage_notes?.join(' · ') || undefined,
      });
    }
  }

  return {
    status: senses.length > 0 ? 'ok' : 'not_found',
    source: 'RAE',
    word: data.word || primary?.lemma || fallbackTerm,
    etymology: primary?.origin?.raw || undefined,
    attribution: 'Diccionario de la lengua española (RAE)',
    senses: senses.slice(0, 12),
    synonyms: Array.from(new Set(synonyms)),
    antonyms: Array.from(new Set(antonyms)),
    url,
  };
}

export async function fetchRae(term: string, signal: AbortSignal): Promise<DictionaryResult> {
  const links = buildReferenceLinks(term);
  const lower = encodeURIComponent(term.toLowerCase());

  try {
    // 1. Exact word lookup (CORS enabled on rae-api.com)
    const directRes = await fetch(`https://rae-api.com/api/words/${lower}`, { signal });
    if (directRes.ok) {
      const json = (await directRes.json()) as { ok?: boolean; data?: RaeApiPayload };
      if (json?.data?.meanings?.length) {
        return mapRaePayload(json.data, term, links.rae);
      }
    }

    // 2. Fallback search for phrases, plurals, or conjugated verbs
    const searchRes = await fetch(`https://rae-api.com/api/search?q=${encodeURIComponent(term)}`, {
      signal,
    });
    if (searchRes.ok) {
      const list = (await searchRes.json()) as { doc?: { id?: string; raw?: string } }[];
      const firstDoc = Array.isArray(list) ? list[0]?.doc : undefined;
      if (firstDoc?.raw) {
        const parsed = JSON.parse(firstDoc.raw) as RaeApiPayload;
        const mapped = mapRaePayload(parsed, firstDoc.id || term, links.rae);
        if (mapped.status === 'ok') {
          if ((mapped.word || '').toLowerCase() !== term.toLowerCase()) {
            mapped.note = `Coincidencia más cercana para «${term}»`;
          }
          return mapped;
        }
      }
    }

    return {
      status: 'not_found',
      source: 'RAE',
      word: term,
      senses: [],
      synonyms: [],
      antonyms: [],
      url: links.rae,
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return {
      status: 'error',
      source: 'RAE',
      word: term,
      senses: [],
      synonyms: [],
      antonyms: [],
      url: links.rae,
    };
  }
}

export async function fetchLarousse(term: string, _signal: AbortSignal): Promise<DictionaryResult> {
  const links = buildReferenceLinks(term);
  return {
    status: 'unavailable',
    source: 'Larousse',
    word: term,
    senses: [],
    synonyms: [],
    antonyms: [],
    url: links.larousse,
    synUrl: links.larousseSynonyms,
    note: 'Modo estático sin servidor: abre el resultado completo en diccionarios.com o consulta el respaldo en vivo abajo.',
  };
}

export async function fetchWiktionary(term: string, signal: AbortSignal): Promise<DictionaryResult> {
  const pageUrl = `https://es.wiktionary.org/wiki/${encodeURIComponent(term.trim().replace(/\s+/g, '_'))}`;
  try {
    const res = await fetch(
      `https://es.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&titles=${encodeURIComponent(
        term.toLowerCase()
      )}&format=json&origin=*`,
      { signal }
    );
    if (!res.ok) {
      return { status: 'error', source: 'Wikcionario', word: term, senses: [], synonyms: [], antonyms: [], url: pageUrl };
    }
    const json = (await res.json()) as {
      query?: { pages?: Record<string, { missing?: string; title?: string; extract?: string }> };
    };
    const pages = json.query?.pages ? Object.values(json.query.pages) : [];
    const page = pages[0];
    if (!page || 'missing' in page || !page.extract) {
      return {
        status: 'not_found',
        source: 'Wikcionario',
        word: term,
        senses: [],
        synonyms: [],
        antonyms: [],
        url: pageUrl,
      };
    }

    const extract = page.extract;
    const lines = extract.split('\n').map((l) => l.trim()).filter(Boolean);
    let etymology: string | undefined;
    let inSpanish = false;
    let section = '';
    const senses: DictionarySense[] = [];
    const synonyms: string[] = [];
    const antonyms: string[] = [];

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^==\s*Espa[ñn]ol\s*==/i.test(line)) {
        inSpanish = true;
        continue;
      }
      if (/^==\s*[^=]+\s*==$/.test(line) && inSpanish) {
        break;
      }
      if (!inSpanish && /^==\s+/.test(line)) continue;
      if (/^===+\s*(.+?)\s*===+$/.test(line)) {
        section = line.replace(/=+/g, '').trim().toLowerCase();
        continue;
      }

      if (section.includes('etimología') && !etymology && line.length > 6) {
        etymology = line;
        continue;
      }

      if (section.includes('sinónimo') || /^sin[óo]nimos?:/i.test(line)) {
        const rawSyns = line.replace(/^sin[óo]nimos?:/i, '');
        rawSyns
          .split(/[,;]/)
          .map((s) => s.replace(/\(.*?\)/g, '').replace(/\.$/, '').trim())
          .filter((s) => s && s.length < 40)
          .forEach((s) => synonyms.push(s));
        continue;
      }

      if (section.includes('antónimo') || /^ant[óo]nimos?:/i.test(line)) {
        const rawAnts = line.replace(/^ant[óo]nimos?:/i, '');
        rawAnts
          .split(/[,;]/)
          .map((s) => s.replace(/\(.*?\)/g, '').replace(/\.$/, '').trim())
          .filter((s) => s && s.length < 40)
          .forEach((s) => antonyms.push(s));
        continue;
      }

      if (
        /^\d+$/.test(line) &&
        i + 1 < lines.length &&
        !section.includes('conjug') &&
        !section.includes('traducción') &&
        !section.includes('referencia')
      ) {
        const nextDef = lines[i + 1];
        if (nextDef && !/^===/.test(nextDef)) {
          senses.push({
            number: line,
            grammar: section || undefined,
            definition: nextDef,
          });
          i += 1;
        }
      }
    }

    return {
      status: senses.length > 0 ? 'ok' : 'not_found',
      source: 'Wikcionario',
      word: page.title || term,
      etymology,
      attribution: 'Wikcionario en español',
      senses: senses.slice(0, 8),
      synonyms: Array.from(new Set(synonyms)),
      antonyms: Array.from(new Set(antonyms)),
      url: pageUrl,
    };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    return { status: 'error', source: 'Wikcionario', word: term, senses: [], synonyms: [], antonyms: [], url: pageUrl };
  }
}

export async function fetchReferences(
  term: string,
  signal: AbortSignal
): Promise<BibliographicReference[]> {
  const results: BibliographicReference[] = [];
  const encoded = encodeURIComponent(term);

  const [wikiResult, crossrefResult, openLibResult] = await Promise.allSettled([
    // 1. Wikipedia ES summary (fallback to search if needed)
    (async (): Promise<BibliographicReference[]> => {
      const res = await fetch(
        `https://es.wikipedia.org/api/rest_v1/page/summary/${encoded}`,
        { signal }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          extract?: string;
          type?: string;
          content_urls?: { desktop?: { page?: string } };
        };
        const safeUrl = safeHttpUrl(data.content_urls?.desktop?.page);
        if (data.title && data.extract && safeUrl && data.type !== 'no-extract') {
          return [
            {
              id: `wiki-${data.title}`,
              title: data.title,
              snippet: data.extract.slice(0, 260) + (data.extract.length > 260 ? '…' : ''),
              sourceLabel: 'Wikipedia en español',
              url: safeUrl,
              kind: 'encyclopedia',
            },
          ];
        }
      }
      const searchRes = await fetch(
        `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encoded}&srlimit=2&format=json&origin=*`,
        { signal }
      );
      if (!searchRes.ok) return [];
      const searchData = (await searchRes.json()) as {
        query?: { search?: { pageid: number; title: string; snippet?: string }[] };
      };
      return (searchData.query?.search || []).slice(0, 2).map((item) => ({
        id: `wiki-${item.pageid}`,
        title: item.title,
        snippet: (item.snippet || '').replace(/<[^>]+>/g, ''),
        sourceLabel: 'Wikipedia en español',
        url: `https://es.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
        kind: 'encyclopedia' as const,
      }));
    })(),

    // 2. Crossref academic articles & DOI citations
    (async (): Promise<BibliographicReference[]> => {
      const res = await fetch(
        `https://api.crossref.org/works?query=${encoded}&rows=4&select=title,author,DOI,URL,published,container-title,publisher`,
        { signal }
      );
      if (!res.ok) return [];
      const data = (await res.json()) as {
        message?: {
          items?: {
            title?: string[];
            author?: { given?: string; family?: string }[];
            DOI?: string;
            URL?: string;
            published?: { 'date-parts'?: number[][] };
            'container-title'?: string[];
            publisher?: string;
          }[];
        };
      };
      return (data.message?.items || [])
        .map((item, idx) => {
          const title = item.title?.[0]?.trim();
          const url = safeHttpUrl(item.DOI ? `https://doi.org/${item.DOI}` : item.URL);
          if (!title || !url) return null;
          const authors = (item.author || [])
            .slice(0, 3)
            .map((a) => [a.given, a.family].filter(Boolean).join(' '))
            .filter(Boolean)
            .join(', ');
          const year = item.published?.['date-parts']?.[0]?.[0];
          const venue = item['container-title']?.[0] || item.publisher;
          return {
            id: `crossref-${item.DOI || idx}`,
            title,
            authors: authors || undefined,
            venue: venue || undefined,
            year: year ? String(year) : undefined,
            sourceLabel: 'Crossref · Artículo académico',
            url,
            kind: 'academic' as const,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    })(),

    // 3. Open Library Spanish books & editions
    (async (): Promise<BibliographicReference[]> => {
      const res = await fetch(
        `https://openlibrary.org/search.json?q=${encoded}&language=spa&limit=3&fields=key,title,author_name,first_publish_year,publisher`,
        { signal }
      );
      if (!res.ok) return [];
      const data = (await res.json()) as {
        docs?: {
          key?: string;
          title?: string;
          author_name?: string[];
          first_publish_year?: number;
          publisher?: string[];
        }[];
      };
      return (data.docs || [])
        .map((doc) => {
          if (!doc.title || !doc.key) return null;
          const url = safeHttpUrl(`https://openlibrary.org${doc.key}`);
          if (!url) return null;
          return {
            id: `ol-${doc.key}`,
            title: doc.title,
            authors: doc.author_name?.slice(0, 2).join(', '),
            venue: doc.publisher?.[0],
            year: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
            sourceLabel: 'Open Library · Libro',
            url,
            kind: 'book' as const,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    })(),
  ]);

  if (wikiResult.status === 'fulfilled') results.push(...wikiResult.value);
  if (crossrefResult.status === 'fulfilled') results.push(...crossrefResult.value);
  if (openLibResult.status === 'fulfilled') results.push(...openLibResult.value);

  return results;
}

export function mergeSynonymsAndAntonyms(
  rae: DictionaryResult,
  larousse: DictionaryResult,
  wiktionary: DictionaryResult
): {
  synonyms: { word: string; sources: string[] }[];
  antonyms: { word: string; sources: string[] }[];
} {
  const synEntries = [
    ...rae.synonyms.map((word) => ({ word, source: 'RAE' })),
    ...larousse.synonyms.map((word) => ({ word, source: 'Larousse' })),
    ...wiktionary.synonyms.map((word) => ({ word, source: 'Wikcionario' })),
  ];
  const antEntries = [
    ...rae.antonyms.map((word) => ({ word, source: 'RAE' })),
    ...larousse.antonyms.map((word) => ({ word, source: 'Larousse' })),
    ...wiktionary.antonyms.map((word) => ({ word, source: 'Wikcionario' })),
  ];

  return {
    synonyms: dedupeTerms(synEntries),
    antonyms: dedupeTerms(antEntries),
  };
}

export function createInitialLookupBundle(term: string): LookupBundle {
  const links = buildReferenceLinks(term);
  return {
    term,
    rae: { status: 'loading', source: 'RAE', word: term, senses: [], synonyms: [], antonyms: [], url: links.rae },
    larousse: {
      status: 'loading',
      source: 'Larousse',
      word: term,
      senses: [],
      synonyms: [],
      antonyms: [],
      url: links.larousse,
      synUrl: links.larousseSynonyms,
    },
    wiktionary: {
      status: 'loading',
      source: 'Wikcionario',
      word: term,
      senses: [],
      synonyms: [],
      antonyms: [],
      url: `https://es.wiktionary.org/wiki/${encodeURIComponent(term.toLowerCase())}`,
    },
    synonyms: [],
    antonyms: [],
    references: [],
    referencesLoading: true,
    links,
  };
}
