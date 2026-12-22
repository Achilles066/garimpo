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
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
    res.end(JSON.stringify(out.slice(0, 6)));
  } catch {
    res.end('[]');
  }
}
