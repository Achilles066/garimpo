// Utilidades compartilhadas pelo servidor de busca.

export async function getJSON(url, opts = {}, ms = 6000) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(ms) });
  const text = await r.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
  if (!r.ok) {
    const err = new Error(body.message || body.error_description || body.error || `HTTP ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return body;
}

// Remove acentos e deixa minúsculo, para comparar textos.
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Palavras da busca que importam (ignora "de", "the", formato etc.).
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'the', 'and', 'e', 'a', 'o', 'vinil', 'vinyl', 'lp', 'cd', 'disco']);
export const tokens = (q) => norm(q).split(/[^a-z0-9]+/).filter((t) => t.length > 1 && !STOP.has(t));

// O anúncio só é relevante se tiver todas as palavras importantes da busca.
export const matches = (title, toks) => {
  const t = norm(title);
  return toks.every((k) => t.includes(k));
};

export function detectFormat(title) {
  const t = norm(title);
  if (/\b(vinil|vinyl|lp|12"|7"|compacto|long ?play)\b/.test(t) || /\blp\b/.test(t)) return 'Vinil';
  if (/\bcd\b|compact disc/.test(t)) return 'CD';
  return null;
}

// Estado no padrão Goldmine, a partir do título ou do campo de condição.
export function detectGrade(text) {
  const m = String(text || '').match(/\b(M-|NM-?|VG\+|VG|EX\+?|G\+|Mint|Near Mint)(?=$|[\s/),.;-])/i);
  if (!m) return null;
  const g = m[1].toUpperCase();
  if (g === 'MINT') return 'M';
  if (g.startsWith('NEAR') || g.startsWith('NM') || g === 'M-') return 'NM';
  if (g.startsWith('EX')) return 'VG+';
  return g;
}

export const median = (xs) => {
  const a = xs.filter((x) => Number.isFinite(x)).sort((p, q) => p - q);
  if (!a.length) return null;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
