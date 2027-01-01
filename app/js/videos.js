import { allSlugs } from './core/catalog.js';

const BAD = { ok: false, error: 'Este no es el archivo de videos de la app.' };

const isMp4 = (bytes) => String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp';

export const parseVideoPack = (text) => {
  try {
    const data = JSON.parse(text);
    const entries = Object.entries(data.videos);
    if (data.format !== 'entreno-videos' || data.version !== 1 || !entries.length) return BAD;
    const known = new Set(allSlugs());
    const videos = {};
    for (const [slug, base64] of entries) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      if (!known.has(slug) || !isMp4(bytes)) return BAD;
      videos[slug] = bytes;
    }
    return { ok: true, videos };
  } catch { return BAD; }
};
