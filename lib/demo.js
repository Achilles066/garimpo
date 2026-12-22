// Resultado de exemplo, usado enquanto nenhuma chave de API foi configurada.
// Vendedores e preços são fictícios.

import { groupAlbums } from './albums.js';

let n = 0;
const L = (o) => ({ image: null, url: `#exemplo-${++n}`, official: false, shipEstimated: false, tax: null, vsRef: null, ...o });

const LISTINGS = [
  L({ o: 'br', src: 'Mercado Livre', title: 'Clube da Esquina - Milton Nascimento & Lô Borges LP duplo 180g lacrado', fmt: 'Vinil', grade: 'NOVO', seller: 'loja exemplo', sellerLevel: 'MercadoLíder Platinum', sellerPct: 98, sellerCount: 5400, priceBRL: 389, shipBRL: 0, totalBRL: 389, trust: 96, vsRef: -0.08, official: true }),
  L({ o: 'br', src: 'Mercado Livre', title: 'Minas - Milton Nascimento LP 1975 EMI-Odeon original', fmt: 'Vinil', grade: 'VG+', seller: 'sebo exemplo', sellerLevel: 'MercadoLíder Gold', sellerPct: 99, sellerCount: 1200, priceBRL: 280, shipBRL: null, totalBRL: 280, trust: 90 }),
  L({ o: 'br', src: 'Mercado Livre', title: 'Travessia - Milton Nascimento LP reedição 2019', fmt: 'Vinil', grade: 'NOVO', seller: 'discos exemplo', sellerPct: 99.5, sellerCount: 860, priceBRL: 249, shipBRL: 0, totalBRL: 249, trust: 91 }),
  L({ o: 'br', src: 'Mercado Livre', title: 'Clube da Esquina - Milton Nascimento CD remasterizado', fmt: 'CD', grade: 'NM', seller: 'cds exemplo', sellerPct: 99.8, sellerCount: 1240, priceBRL: 54, shipBRL: null, totalBRL: 54, trust: 93 }),
  L({ o: 'br', src: 'Mercado Livre', title: 'Geraes - Milton Nascimento LP 1976 capa com desgaste', fmt: 'Vinil', grade: 'VG', seller: 'vinis exemplo', sellerPct: 97, sellerCount: 310, priceBRL: 160, shipBRL: null, totalBRL: 160, trust: 78 }),
  L({ o: 'int', src: 'eBay', title: 'Milton Nascimento Lo Borges Clube Da Esquina LP Japan OBI NM', fmt: 'Vinil', grade: 'NM', seller: 'japan_example', sellerPct: 99.9, sellerCount: 8400, country: 'JP', price: 85, currency: 'USD', priceBRL: 467, shipBRL: 160, tax: { ii: 376, icms: 251 }, totalBRL: 1254, trust: 95, vsRef: -0.05 }),
  L({ o: 'int', src: 'eBay', title: 'Milton Nascimento Courage LP A&M 1969 US original VG+', fmt: 'Vinil', grade: 'VG+', seller: 'usa_example', sellerPct: 99.7, sellerCount: 3050, country: 'US', price: 40, currency: 'USD', priceBRL: 220, shipBRL: 140, tax: { ii: 216, icms: 144 }, totalBRL: 720, trust: 89 }),
  L({ o: 'int', src: 'eBay', title: 'Milton Nascimento Milton CD 1976 US', fmt: 'CD', grade: 'NM', seller: 'cd_example', sellerPct: 99.6, sellerCount: 510, country: 'US', price: 12, currency: 'USD', priceBRL: 66, shipBRL: 90, tax: { ii: 94, icms: 62 }, totalBRL: 312, trust: 87 }),
];

const RELEASES = [
  { id: 1, artist: 'Milton Nascimento & Lô Borges', title: 'Clube da Esquina', year: 1972, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album, Gatefold', label: 'EMI-Odeon', cover: null, forSale: 48, lowestBRL: 320, url: '#', sellBR: '#', sellAll: '#' },
  { id: 5, artist: 'Milton Nascimento & Lô Borges', title: 'Clube da Esquina', year: 1985, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album, Reissue', label: 'EMI-Odeon', cover: null, forSale: 10, lowestBRL: 556, url: '#', sellBR: '#', sellAll: '#' },
  { id: 6, artist: 'Milton Nascimento & Lô Borges', title: 'Clube da Esquina', year: 2017, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album, Reissue, Remastered', label: 'Polysom', cover: null, forSale: 8, lowestBRL: 290, url: '#', sellBR: '#', sellAll: '#' },
  { id: 7, artist: 'Milton Nascimento', title: 'Travessia', year: 1967, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album', label: 'Codil', cover: null, forSale: 6, lowestBRL: 450, url: '#', sellBR: '#', sellAll: '#' },
  { id: 2, artist: 'Milton Nascimento', title: 'Minas', year: 1975, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album', label: 'EMI-Odeon', cover: null, forSale: 21, lowestBRL: 240, url: '#', sellBR: '#', sellAll: '#' },
  { id: 3, artist: 'Milton Nascimento', title: 'Geraes', year: 1976, country: 'Brazil', fmt: 'Vinil', details: 'LP, Album', label: 'EMI-Odeon', cover: null, forSale: 17, lowestBRL: 210, url: '#', sellBR: '#', sellAll: '#' },
  { id: 4, artist: 'Milton Nascimento', title: 'Courage', year: 1969, country: 'US', fmt: 'Vinil', details: 'LP, Album', label: 'A&M Records', cover: null, forSale: 35, lowestBRL: 190, url: '#', sellBR: '#', sellAll: '#' },
];

export function demoResult(q, fmt = 'all') {
  const f = (x) => fmt === 'all' || x.fmt === fmt;
  return {
    q,
    fmt,
    demo: true,
    refBRL: 230,
    fx: { USD: 5.5, EUR: 6, live: false },
    sources: [
      { name: 'Discogs', status: 'sem-chave', count: 0 },
      { name: 'Mercado Livre', status: 'sem-chave', count: 0 },
      { name: 'eBay', status: 'sem-chave', count: 0 },
    ],
    albums: groupAlbums(RELEASES.filter(f), LISTINGS.filter(f), q),
    hidden: { br: { 'Item não oficial ou incompleto': 6, 'Preço baixo demais, suspeito': 3, 'Vendedor novo, sem histórico': 5 }, int: { 'Nota de confiança baixa': 4, 'Item não oficial ou incompleto': 5 } },
  };
}
