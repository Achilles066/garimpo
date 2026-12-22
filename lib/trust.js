// Nota de confiança de 0 a 100 de um anúncio, e motivo para escondê-lo.
//
//   Vendedor (até 45): % de avaliações positivas e quantidade de vendas.
//   Estado   (até 25): estado do disco no padrão Goldmine (M, NM, VG+, ...).
//   Preço    (até 20): comparação com o preço de referência do Discogs.
//   Loja     (até 10): loja oficial ou verificada.
//
// Esconde o anúncio quando o título indica item não oficial ou incompleto,
// quando o preço é baixo demais em relação à referência, quando o vendedor é
// novo ou quando a nota final fica abaixo de MIN_SCORE.

export const MIN_SCORE = 65;

const FLAGS = new RegExp(
  [
    'bootleg', 'unofficial', 'nao oficial', 'pirata', 'replica', 'reproducao', 'counterfeit', 'fake',
    'cover only', 'sleeve only', 'jacket only', 'case only', 'empty (sleeve|jacket|case)', 'no (record|vinyl|disc)',
    'capa apenas', 'apenas a capa', 'so a capa', 'somente (a )?capa', 'sem (o )?(disco|vinil|cd)', 'encarte apenas',
    'quadro', 'poster', 'camiseta', 't-shirt', 'adesivo', 'sticker', 'slipmat', 'relogio', 'clock',
  ].map((s) => `\\b${s}\\b`).join('|'),
  'i'
);

const COND = { M: 1, NM: 0.95, 'VG+': 0.85, VG: 0.68, 'G+': 0.5, G: 0.4, F: 0.2, P: 0.1, NOVO: 1, USADO: 0.72 };

const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function scoreListing({ title, sellerPct, sellerCount, grade, priceBRL, refBRL, official }) {
  if (FLAGS.test(plain(title))) return { score: 0, hide: 'Item não oficial ou incompleto' };
  if (sellerCount != null && sellerCount < 5) return { score: 0, hide: 'Vendedor novo, sem histórico' };

  let s = 0;
  // Vendedor
  if (sellerPct == null) s += 18;
  else s += Math.max(0, Math.min(1, (sellerPct - 90) / 10)) * 30;
  s += Math.min(15, Math.log10((sellerCount ?? 10) + 1) * 5);
  // Estado
  s += (COND[grade] ?? 0.7) * 25;
  // Preço
  let vsRef = null;
  if (refBRL && priceBRL) {
    const r = priceBRL / refBRL;
    vsRef = r - 1;
    if (r < 0.3) return { score: 0, hide: 'Preço baixo demais, suspeito' };
    s += r <= 1.1 ? 20 : r <= 1.6 ? 14 : r <= 2.5 ? 8 : 3;
  } else {
    s += 12;
  }
  // Loja
  s += official ? 10 : 5;

  const score = Math.round(Math.min(100, s));
  if (score < MIN_SCORE) return { score, vsRef, hide: 'Nota de confiança baixa' };
  return { score, vsRef };
}
