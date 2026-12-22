# Garimpo

Busca vinis e CDs no Discogs, no Mercado Livre e no eBay, dá uma nota de confiança a cada anúncio, esconde os suspeitos e separa o que está à venda **no Brasil** do que vem **de fora** (com frete e impostos estimados).

## Como funciona

- `public/`: o site (HTML, CSS e JS puros, estilo Apple claro).
- `api/search.js`: função que roda na Vercel e consulta as lojas.
- `lib/sources/`: uma conexão por loja (Discogs, eBay, Mercado Livre).
- `lib/trust.js`: a nota de confiança (vendedor, estado do disco, preço vs. Discogs, loja oficial).
- `lib/tax.js`: estimativa de importação (60% + ICMS, alíquota ajustável).
- Sem nenhuma chave configurada, o site funciona em **modo de exemplo**.

## Colocar no ar (Vercel, grátis)

1. Entre em vercel.com com a sua conta do GitHub.
2. **Add New → Project** e escolha o repositório `garimpo`. Framework: **Other**. Clique em **Deploy**.
3. Em **Settings → Environment Variables**, cadastre as chaves abaixo e faça **Redeploy**.

## Chaves (todas gratuitas)

| Variável | Onde pegar |
| --- | --- |
| `DISCOGS_TOKEN` | discogs.com → Configurações → Desenvolvedores → Gerar novo token |
| `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET` | developer.ebay.com → Application Keys → conjunto **Production** (App ID e Cert ID) |
| `ML_CLIENT_ID`, `ML_CLIENT_SECRET` | developers.mercadolivre.com.br → Criar aplicação |
| `ICMS_RATE` (opcional) | Alíquota de ICMS do seu estado para compras internacionais, ex.: `0.17`. Padrão `0.20` |

Nunca coloque as chaves em arquivos do repositório: só nas configurações da Vercel (ou num `.env` local, que o git ignora).

## Rodar no computador

```bash
cp .env.example .env   # preencha as chaves que tiver
npm run dev            # abre em http://localhost:3000
npm test
```

## Limites conhecidos

- O Discogs não libera os anúncios individuais pela API: o site mostra as versões do disco, quantas cópias estão à venda e o menor preço, com links para os vendedores no Brasil e no mundo.
- O valor de importação é estimativa; o oficial é calculado na chegada.
- A nota de confiança reduz o risco, mas não garante o produto: confira fotos e descrição antes de comprar.
