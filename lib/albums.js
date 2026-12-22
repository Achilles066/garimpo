// Agrupa versões (Discogs) e anúncios (lojas) por disco, como uma playlist:
// cada disco tem uma capa, as versões explicadas em português simples e as
// ofertas de onde comprar.

import { norm } from './util.js';

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'the', 'and', 'e', 'a', 'o', 'of']);
// Palavras do título, incluindo números ("2" em "Clube da Esquina 2").
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w));

const COUNTRY_PT = {
  Brazil: 'Brasil', US: 'EUA', USA: 'EUA', UK: 'Inglaterra', Japan: 'Japão', Germany: 'Alemanha', France: 'França',
  Italy: 'Itália', Spain: 'Espanha', Netherlands: 'Holanda', Europe: 'Europa', Canada: 'Canadá', Argentina: 'Argentina',
  Portugal: 'Portugal', Mexico: 'México', Australia: 'Austrália', 'UK & Europe': 'Europa', 'USA & Canada': 'EUA',
};

export const countryPt = (c) => (c ? COUNTRY_PT[c] || c : null);

const albumKey = (artist, title) => `${norm(title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}--${norm(artist).split(/[^a-z0-9]+/)[0] || 'x'}`;

function explainVersion(v, firstYear) {
  const d = norm(v.details);
  const pais = countryPt(v.country);
  const fora = pais && pais !== 'Brasil' ? ` Feita em ${pais}.` : '';
  if (!v.year) return { kind: 'Edição sem data', explain: `O Discogs não informa o ano desta edição.${fora}` };
  const reissue = /reissue|repress|remaster|re-?edi/.test(d);
  const som = /\bmono\b/.test(d) ? ' Versão em mono (som num canal só, como era antigamente).' : /stereo/.test(d) && v.year < 1975 ? ' Versão em estéreo.' : '';
  if (v.year === firstYear && !reissue) {
    return { kind: `Original de ${v.year}`, explain: `Primeira tiragem do disco. Mais rara e costuma ser mais cara.${som}${fora}` };
  }
  if (v.year === firstYear) {
    return { kind: `Nova tiragem de ${v.year}`, explain: `Prensada de novo no mesmo ano do original. Quase tão antiga quanto ele, e costuma custar menos.${som}${fora}` };
  }
  return {
    kind: `Reedição de ${v.year}`,
    explain: `Lançada de novo em ${v.year}${/remaster/.test(d) ? ', com o som remasterizado' : ''}. Costuma ser mais fácil de achar e mais barata.${fora}`,
  };
}

export function groupAlbums(releases, listings, q) {
  const albums = [];
  const byKey = new Map();
  for (const r of releases) {
    const key = albumKey(r.artist, r.title);
    let a = byKey.get(key);
    if (!a) {
      a = { key, title: r.title, artist: r.artist, year: null, cover: null, versions: [], listings: [] };
      byKey.set(key, a);
      albums.push(a);
    }
    a.versions.push(r);
  }

  for (const a of albums) {
    const years = a.versions.map((v) => Number(v.year)).filter((y) => y > 1900);
    a.year = years.length ? Math.min(...years) : null;
    a.versions.sort((x, y) => (Number(x.year) || 9999) - (Number(y.year) || 9999));
    a.versions = a.versions.map((v) => ({ ...v, country: countryPt(v.country), ...explainVersion({ ...v, year: Number(v.year) || null }, a.year) }));
    a.cover = (a.versions.find((v) => v.cover && Number(v.year) === a.year) || a.versions.find((v) => v.cover) || {}).cover || null;
    a.toks = words(a.title);
  }

  // Cada anúncio vai para o disco cujo título ele contém (o título mais longo ganha,
  // para "Clube da Esquina 2" não cair em "Clube da Esquina").
  const ordered = [...albums].sort((x, y) => y.toks.length - x.toks.length);
  const others = [];
  for (const l of listings) {
    const t = norm(l.title);
    const ws = new Set(words(l.title));
    const a = ordered.find((al) => al.toks.length && al.toks.every((k) => ws.has(k) || (k.length > 3 && t.includes(k))));
    (a ? a.listings : others).push(l);
  }
  if (others.length) {
    albums.push({ key: 'outros', title: albums.length ? 'Outros anúncios' : q, artist: albums.length ? 'Que não reconhecemos como um disco específico' : '', year: null, cover: others.find((l) => l.image)?.image || null, versions: [], listings: others, toks: [] });
  }

  for (const a of albums) {
    delete a.toks;
    a.listings.sort((x, y) => y.trust - x.trust || x.totalBRL - y.totalBRL);
    const prices = [...a.listings.map((l) => l.totalBRL), ...a.versions.map((v) => v.lowestBRL)].filter((p) => p > 0);
    a.fromBRL = prices.length ? Math.min(...prices) : null;
    a.offers = a.listings.length + a.versions.reduce((n, v) => n + (v.forSale || 0), 0);
  }
  return albums;
}
