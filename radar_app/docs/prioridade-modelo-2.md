# Prioridade: modelo 2 (29/11/2026)

O modelo 2 é o padrão. O interruptor `RADAR_MODELO_PRIORIDADE=anterior` no servidor volta às regras de 27/11, sem mudar dados. O Radar mostra a comparação: o aviso com o sweet spot antes e depois e o hotspot, o filtro "Só as que mudaram" e "era B1" ao lado da classe.

## O que muda

| Peça | Modelo anterior (27/11) | Modelo 2 (29/11) |
|---|---|---|
| ICP | Tier oficial A/B/C → 5 / 3 / 2 | **ICP em camadas** (`lib/icp-camadas.ts`): A1 5 · A2 4,5 · B1 4 · B2 3,5 · C 2,5 |
| Sweet spot | Nota ≥ 4,0, Sinais ≥ 3 | **Nota ≥ 3,5**, ICP ≥ 4, **Sinais ≥ 2** (ao menos um fato real), Digital ≥ 3 |
| Hotspot | — | Dentro do sweet spot, **nota ≥ 4 e Sinais ≥ 3**: abordar agora |
| Oportunidade digital | Régua de espaço: L1 2 · L2 4 · L3 4 · L4 3 | **Viabilidade**: L1 3 · L2 a L4 4. A aquisição fraca (L1) vira dor do ICP |
| Clima | Peso 0,5 | Ancorado, ±0,25 (`RADAR_CLIMA_NA_NOTA`) |

## ICP em camadas

A tese: a Velora procura **empresas B2B que vendem tecnologia customizável com processos de compra longos**.

1. **Filtros (C):**
   - B2B: app ou marketplace de consumo fica fora; Martech e Adtech são B2B;
   - sede em SP, PR, SC ou RS;
   - atividade de TI;
   - porte ME ou EPP na Receita.
2. **Tese:** entrega customizável **e** processo longo, cada um com grau de evidência.
   - **Customizável:** projeto sob medida ou produto configurável (o SaaS customizável entra). SaaS de prateleira não entra.
   - **Fontes, em ordem:** `payload.revisaoTese` (pesquisa registrada), depois a requalificação 2G, depois a inferência pelo modelo de negócio, pela descrição e pela oferta.
   - **Faturamento declarado como evidência:** até R$ 220 mil por pessoa por ano reforça a customização; R$ 330 mil ou mais sugere prateleira.
3. **Dores**, que separam A1 de A2:
   - área comercial sem liderança de receita (pesquisada, ou comitê com 3 ou mais pessoas mapeadas);
   - aquisição L1 no Atlas;
   - fundador vendendo;
   - platô (equipe estagnada ou encolhendo, pelo OGI).
4. **Porte:** referência de R$ 10 a 100 milhões. **Não elimina ninguém.**
   - Acima de R$ 100 milhões: marca de atenção e teto em A2.
   - **Fontes, em ordem:** faturamento declarado pela própria empresa (`payload.revisaoTamanho`, até 2 anos), depois a requalificação, depois a inferência por funcionários × receita por pessoa do modelo.
   - **Receita por pessoa (central):** serviço R$ 170 mil, misto R$ 250 mil, produto R$ 330 mil. Referências de mercado: Brasscom 2024, Stefanini e CI&T 2024, benchmarks de SaaS.

| Nível | Regra |
|---|---|
| A1 | Tese, mais pelo menos 1 dor, mais sede confirmada |
| A2 | Tese |
| B1 | Tese parcial |
| B2 | Tese sem evidência |
| C | Reprovada nos filtros |

O Tier oficial gravado não muda. A tela mostra o nível novo e o Tier oficial lado a lado.

## Testes

`scripts/tests/prioridade-modelo2.test.mjs`. Os casos são ilustrativos. As funções puras, sem modelo explícito, seguem as regras anteriores, então os testes antigos continuam valendo. O app passa o modelo 2 pelo servidor.
