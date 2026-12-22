// Junta as fontes, converte preços, estima importação, dá a nota de confiança
// e separa em Nacional (à venda no Brasil) e Internacional.

import { discogs } from './sources/discogs.js';
import { ebay } from './sources/ebay.js';
import { mercadolivre } from './sources/mercadolivre.js';
import { getRates, toBRL } from './fx.js';
import { importEstimate } from './tax.js';
import { scoreListing } from './trust.js';
import { tokens, matches, detectFormat, median } from './util.js';
import { groupAlbums } from './albums.js';

// Frete internacional médio quando o anúncio não informa (em reais).
const DEFAULT_INTL_SHIP_BRL = 180;

const safe = (p) => p.catch((e) => ({ status: 'erro', msg: String(e.message || e).slice(0, 120), items: [] }));

export async function runSearch(q, fmt = 'all') {
  const [rates, d, e, m] = await Promise.all([
    getRates(),
    safe(discogs(q, fmt)),
    safe(ebay(q, fmt)),
    safe(mercadolivre(q, fmt)),
  ]);

  const toks = tokens(q);
  const releases = d.items.filter((r) => matches(`${r.artist} ${r.title}`, toks) || !toks.length);
  // Preço de referência: mediana dos menores preços no Discogs.
  const refBRL = median(releases.map((r) => r.lowestBRL));

  const listings = [];
  const hidden = { br: {}, int: {} };
  const hide = (o, why) => { hidden[o][why] = (hidden[o][why] || 0) + 1; };

  for (const it of [...m.items, ...e.items]) {
    if (!matches(it.title, toks)) continue;
    const f = detectFormat(it.title);
    if (fmt !== 'all' && f && f !== fmt) continue;

    const o = it.country === 'BR' ? 'br' : 'int';
    const priceBRL = toBRL(it.price, it.currency, rates);
    if (!priceBRL) continue;

    let totalBRL = priceBRL, shipBRL = null, tax = null;
    if (o === 'br') {
      shipBRL = it.ship === 0 ? 0 : null;
    } else {
      shipBRL = it.ship != null ? toBRL(it.ship, it.shipCurrency, rates) : DEFAULT_INTL_SHIP_BRL;
      tax = importEstimate({ itemBRL: priceBRL, shipBRL, usdRate: rates.USD });
      totalBRL = tax.total;
    }

    const t = scoreListing({ ...it, priceBRL, refBRL });
    if (t.hide) { hide(o, t.hide); continue; }

    listings.push({
      o,
      src: it.src,
      title: it.title,
      fmt: f || 'Disco',
      grade: it.grade,
      image: it.image,
      url: it.url,
      seller: it.seller,
      sellerLevel: it.sellerLevel || null,
      sellerPct: it.sellerPct,
      sellerCount: it.sellerCount,
      country: it.country,
      official: it.official,
      price: it.price,
      currency: it.currency,
      priceBRL,
      shipBRL,
      shipEstimated: o === 'int' && it.ship == null,
      tax: tax && { ii: tax.ii, icms: tax.icms },
      totalBRL,
      trust: t.score,
      vsRef: t.vsRef,
    });
  }

  // Melhores primeiro: nota alta e preço total baixo.
  listings.sort((a, b) => b.trust - a.trust || a.totalBRL - b.totalBRL);

  return {
    q,
    fmt,
    demo: false,
    refBRL,
    fx: { USD: rates.USD, EUR: rates.EUR, live: rates.live, source: rates.source },
    sources: [
      { name: 'Discogs', status: d.status, msg: d.msg, count: releases.length },
      { name: 'Mercado Livre', status: m.status, msg: m.msg, count: m.items.length },
      { name: 'eBay', status: e.status, msg: e.msg, count: e.items.length },
    ],
    albums: groupAlbums(releases, listings.slice(0, 80), q),
    hidden,
  };
}

export const anySourceConfigured = () =>
  Boolean(process.env.DISCOGS_TOKEN || process.env.EBAY_CLIENT_ID || process.env.ML_CLIENT_ID || process.env.ML_TRY_PUBLIC);
