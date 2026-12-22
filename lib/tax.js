// Estimativa do custo de importação de uma compra internacional para pessoa física.
//
// Regras usadas (simplificadas, sempre mostradas como "estimativa"):
// - Loja no programa Remessa Conforme: até US$ 50 paga 20% de imposto de importação;
//   acima de US$ 50 paga 60% com desconto de US$ 20.
// - Loja fora do programa (caso de vendedores do eBay e do Discogs): 60% sobre o total.
// - ICMS estadual "por dentro" sobre (valor + frete + imposto de importação).
//   A alíquota muda por estado; padrão 20%, ajustável pela variável ICMS_RATE.

export function importEstimate({ itemBRL, shipBRL = 0, usdRate, conforme = false }) {
  const icmsRate = Number(process.env.ICMS_RATE) || 0.2;
  const base = itemBRL + shipBRL;
  let ii;
  if (conforme) {
    const baseUSD = base / usdRate;
    ii = baseUSD <= 50 ? base * 0.2 : Math.max(0, base * 0.6 - 20 * usdRate);
  } else {
    ii = base * 0.6;
  }
  const icms = ((base + ii) / (1 - icmsRate)) * icmsRate;
  return { base, ii, icms, total: base + ii + icms };
}
