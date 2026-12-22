// GET /api/suggest?q=...  Sugestões enquanto a pessoa digita, com capa.
// Usa a busca de "masters" do Discogs (um resultado por disco, não por versão).

const DEMO = [
  { artist: 'Milton Nascimento & Lô Borges', title: 'Clube da Esquina', year: 1972 },
  { artist: 'Milton Nascimento', title: 'Minas', year: 1975 },
  { artist: 'Milton Nascimento', title: 'Geraes', year: 1976 },
  { artist: 'Tim Maia', title: 'Racional', year: 1975 },
  { artist: 'Pink Floyd', title: 'The Wall', year: 1979 },
];

const clean = (x) => String(x || '').replace(/\*(?=\s|$|,|&)/g, '').replace(/\s\(\d+\)(?=\s|$|,|&)/g, '').trim();
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

async function masters(q, token) {
  const params = new URLSearchParams({ q, type: 'master', per_page: '6' });
  const r = await fetch(`https://api.discogs.com/database/search?${params}`, {
    headers: { 'User-Agent': 'GarimpoDiscos/1.0', Authorization: `Discogs token=${token}` },
    signal: AbortSignal.timeout(4000),
  });
  const j = await r.json();
  const seen = new Set();
  const out = [];
  for (const m of j.results || []) {
    const [artist, ...rest] = String(m.title || '').split(' - ').map(clean);
    const item = { artist: rest.length ? artist : '', title: rest.length ? rest.join(' - ') : artist, year: Number(m.year) || null, cover: m.thumb && !/spacer\.gif/.test(m.thumb) ? m.thumb : null };
    const k = plain(`${item.artist}|${item.title}`);
    if (!seen.has(k)) { seen.add(k); out.push(item); }
  }
  return out;
}

// Distância entre duas palavras (quantas letras trocar, tirar ou pôr).
function dist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'the', 'and', 'of']);
const wordsOf = (s) => plain(s).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));

// Cada palavra digitada precisa ser igual ou quase igual a alguma do resultado.
export function looksLike(typed, candidate) {
  const cand = wordsOf(candidate);
  return wordsOf(typed).every((w) => cand.some((c) => c === w || (w.length >= 4 && dist(w, c) <= (w.length >= 7 ? 2 : 1))));
}

export default async function handler(req, res) {
  const q = (new URL(req.url, 'http://localhost').searchParams.get('q') || '').trim().slice(0, 80);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (q.length < 2) return res.end('[]');

  const token = process.env.DISCOGS_TOKEN;
  if (!token) {
    const p = plain(q);
    return res.end(JSON.stringify(DEMO.filter((d) => plain(`${d.artist} ${d.title}`).includes(p)).map((d) => ({ ...d, cover: null }))));
  }
  try {
    let out = await masters(q, token);
    // Nada encontrado? Provavelmente erro de digitação: tenta tirando uma palavra
    // de cada vez e fica só com resultados parecidos com o que foi escrito.
    if (!out.length) {
      const words = q.split(/\s+/).filter(Boolean);
      const tries = words.length > 1 ? words.map((_, i) => words.filter((__, j) => j !== i).join(' ')) : [];
      const found = (await Promise.all(tries.slice(0, 4).map((t) => masters(t, token).catch(() => [])))).flat();
      const seen = new Set();
      out = found.filter((x) => {
        const k = plain(`${x.artist}|${x.title}`);
        if (seen.has(k) || !looksLike(q, `${x.artist} ${x.title}`)) return false;
        seen.add(k);
        return true;
      });
    }
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.end(JSON.stringify(out.slice(0, 6)));
  } catch {
    res.end('[]');
  }
}
