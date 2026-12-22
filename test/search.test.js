// Testes com respostas simuladas das APIs (sem rede).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { scoreListing } from '../lib/trust.js';
import { importEstimate } from '../lib/tax.js';
import { detectGrade, detectFormat, tokens, matches } from '../lib/util.js';

test('nota de confiança: vendedor ótimo e disco NM passa', () => {
  const t = scoreListing({ title: 'Clube da Esquina LP', sellerPct: 99.8, sellerCount: 1200, grade: 'NM', priceBRL: 300, refBRL: 320 });
  assert.ok(t.score >= 90, `nota ${t.score}`);
  assert.equal(t.hide, undefined);
});

test('nota de confiança: esconde bootleg, capa sem disco, preço suspeito e vendedor novo', () => {
  assert.match(scoreListing({ title: 'Pink Floyd The Wall LP Bootleg' }).hide, /não oficial/);
  assert.match(scoreListing({ title: 'Capa apenas Clube da Esquina, sem o disco' }).hide, /não oficial/);
  assert.match(scoreListing({ title: 'LP', sellerPct: 100, sellerCount: 900, priceBRL: 30, refBRL: 300 }).hide, /baixo demais/);
  assert.match(scoreListing({ title: 'LP', sellerPct: 100, sellerCount: 2 }).hide, /novo/);
});

test('imposto: 60% + ICMS 20% por dentro', () => {
  const r = importEstimate({ itemBRL: 467, shipBRL: 160, usdRate: 5.5 });
  assert.equal(Math.round(r.ii), 376);
  assert.equal(Math.round(r.icms), 251);
  assert.equal(Math.round(r.total), 1254);
});

test('detecta formato e estado pelo título', () => {
  assert.equal(detectFormat('Milton Nascimento Minas LP 1975'), 'Vinil');
  assert.equal(detectFormat('Tim Maia Racional CD remaster'), 'CD');
  assert.equal(detectGrade('Clube da Esquina LP Japan OBI NM'), 'NM');
  assert.equal(detectGrade('Courage LP VG+ US original'), 'VG+');
  assert.ok(matches('Milton Nascimento – Clube Da Esquina LP', tokens('clube da esquina vinil')));
  assert.ok(!matches('Lô Borges disco do tênis', tokens('clube da esquina')));
});

// ---- Fluxo completo com fetch simulado ----
const routes = [];
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
beforeEach(() => {
  process.env.DISCOGS_TOKEN = 'x';
  process.env.EBAY_CLIENT_ID = 'x';
  process.env.EBAY_CLIENT_SECRET = 'y';
  process.env.ML_CLIENT_ID = 'x';
  process.env.ML_CLIENT_SECRET = 'y';
  globalThis.fetch = async (url) => {
    const u = String(url);
    for (const [re, fn] of routes) if (re.test(u)) return fn(u);
    return reply({ message: 'não simulado' }, 404);
  };
});

routes.push(
  [/awesomeapi/, () => reply({ USDBRL: { bid: '5.50' }, EURBRL: { bid: '6.00' }, GBPBRL: { bid: '7' }, JPYBRL: { bid: '0.037' }, CADBRL: { bid: '4' }, AUDBRL: { bid: '3.6' } })],
  [/discogs\.com\/database\/search/, () => reply({ results: [
    { id: 11, title: 'Milton Nascimento & Lô Borges - Clube Da Esquina', year: '1972', country: 'Brazil', format: ['Vinyl', 'LP', 'Album'], label: ['EMI-Odeon'], catno: 'SMOFB 3721/22', cover_image: 'https://i.discogs.com/a.jpg', community: { have: 900, want: 1500 } },
    { id: 12, title: 'Milton Nascimento & Lô Borges - Clube Da Esquina', year: '2000', format: ['Vinyl', 'LP', 'Unofficial Release'], cover_image: 'https://i.discogs.com/b.jpg' },
  ] })],
  [/marketplace\/stats\/11/, () => reply({ num_for_sale: 40, lowest_price: { value: 300, currency: 'BRL' } })],
  [/ebay\.com\/identity/, () => reply({ access_token: 'tok', expires_in: 7200 })],
  [/ebay\.com\/buy\/browse/, () => reply({ itemSummaries: [
    { title: 'Milton Nascimento Clube Da Esquina LP Japan OBI NM', price: { value: '85.00', currency: 'USD' }, shippingOptions: [{ shippingCost: { value: '29.00', currency: 'USD' } }], itemLocation: { country: 'JP' }, seller: { username: 'jp', feedbackPercentage: '99.9', feedbackScore: 8400 }, itemWebUrl: 'https://www.ebay.com/itm/1', image: { imageUrl: 'https://i.ebayimg.com/1.jpg' }, condition: 'Used' },
    { title: 'Clube Da Esquina LP bootleg', price: { value: '20', currency: 'USD' }, itemLocation: { country: 'US' }, seller: { username: 'b', feedbackPercentage: '99', feedbackScore: 300 }, itemWebUrl: 'https://www.ebay.com/itm/2' },
  ] })],
  [/mercadolibre\.com\/oauth/, () => reply({ access_token: 'ml', expires_in: 21600 })],
  [/sites\/MLB\/search/, () => reply({ results: [
    { title: 'Lp Clube Da Esquina Milton Nascimento Lô Borges 180g Lacrado', price: 389, currency_id: 'BRL', condition: 'new', permalink: 'https://produto.mercadolivre.com.br/MLB-1', thumbnail: 'http://http2.mlstatic.com/D_1-I.jpg', shipping: { free_shipping: true }, seller: { id: 7 }, official_store_id: 99 },
    { title: 'Clube Da Esquina Vinil', price: 40, currency_id: 'BRL', condition: 'used', permalink: 'https://produto.mercadolivre.com.br/MLB-2', seller: { id: 8 } },
    { title: 'Camiseta Clube Da Esquina', price: 60, currency_id: 'BRL', permalink: 'https://produto.mercadolivre.com.br/MLB-3', seller: { id: 7 } },
  ] })],
  [/users\/7/, () => reply({ nickname: 'LOJA', seller_reputation: { power_seller_status: 'platinum', transactions: { total: 5400, ratings: { positive: 0.98 } } } })],
  [/users\/8/, () => reply({ nickname: 'NOVO', seller_reputation: { transactions: { total: 1, ratings: { positive: 1 } } } })]
);

test('busca completa: separa, filtra e calcula', async () => {
  const { runSearch } = await import('../lib/search.js');
  const d = await runSearch('clube da esquina', 'all');
  assert.deepEqual(d.sources.map((s) => s.status), ['ok', 'ok', 'ok']);
  assert.equal(d.albums.length, 1, 'um disco só');
  const album = d.albums[0];
  assert.equal(album.versions.length, 1, 'remove a prensagem não oficial');
  assert.equal(album.versions[0].kind, 'Original de 1972');
  assert.equal(album.artist, 'Milton Nascimento & Lô Borges');
  assert.equal(d.refBRL, 300);

  const br = album.listings.filter((l) => l.o === 'br');
  const int = album.listings.filter((l) => l.o === 'int');
  assert.equal(br.length, 1, 'só o LP lacrado passa no Brasil');
  assert.equal(br[0].shipBRL, 0);
  assert.ok(br[0].official);
  assert.equal(br[0].image, 'https://http2.mlstatic.com/D_1-O.jpg');
  assert.equal(int.length, 1);
  assert.equal(int[0].grade, 'NM');
  assert.ok(int[0].totalBRL > int[0].priceBRL * 2, 'total inclui frete e impostos');
  assert.equal(d.hidden.br['Item não oficial ou incompleto'], 1);
  assert.ok(d.hidden.br['Vendedor novo, sem histórico'] === 1 || d.hidden.br['Preço baixo demais, suspeito'] === 1);
  assert.equal(d.hidden.int['Item não oficial ou incompleto'], 1);
});

test('sem chaves: Mercado Livre recusado não derruba a busca', async () => {
  delete process.env.ML_CLIENT_ID;
  routes.unshift([/sites\/MLB\/search/, () => reply({ message: 'forbidden' }, 403)]);
  const { runSearch } = await import('../lib/search.js');
  const d = await runSearch('clube da esquina', 'all');
  routes.shift();
  assert.equal(d.sources.find((s) => s.name === 'Mercado Livre').status, 'sem-chave');
  assert.ok(d.albums.flatMap((a) => a.listings).some((l) => l.src === 'eBay'));
});

test('agrupa por disco e explica as versões', async () => {
  const { groupAlbums } = await import('../lib/albums.js');
  const rel = (id, title, year, details, country = 'Brazil') => ({ id, artist: 'Milton Nascimento', title, year, details, country, cover: null, forSale: 2, lowestBRL: 100 + id });
  const albums = groupAlbums(
    [rel(1, 'Clube da Esquina 2', 1978, 'LP, Album'), rel(2, 'Clube da Esquina', 1972, 'LP, Album'), rel(3, 'Clube da Esquina', 2017, 'LP, Reissue, Remastered'), rel(4, 'Clube da Esquina', 1990, 'LP', 'Japan')],
    [{ title: 'LP Clube da Esquina 2 Milton', trust: 90, totalBRL: 200 }, { title: 'Clube da Esquina vinil', trust: 95, totalBRL: 300 }, { title: 'Camiseta banda', trust: 80, totalBRL: 50 }],
    'clube'
  );
  assert.deepEqual(albums.map((a) => a.title), ['Clube da Esquina 2', 'Clube da Esquina', 'Outros anúncios']);
  assert.equal(albums[0].listings.length, 1);
  assert.equal(albums[1].listings[0].totalBRL, 300);
  assert.deepEqual(albums[1].versions.map((v) => v.kind), ['Original de 1972', 'Reedição de 1990', 'Reedição de 2017']);
  assert.match(albums[1].versions[1].explain, /Japão/);
  assert.match(albums[1].versions[2].explain, /remasterizado/);
});
