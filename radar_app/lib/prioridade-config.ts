/**
 * Prioridade integrada (experimental) — módulo único de configuração. O cálculo (lib/prioridade.ts), o painel
 * "Como ler a prioridade" e os testes leem daqui: mudar um limite aqui muda a regra e o texto da tela juntos.
 *
 * Tudo aqui é PROPOSTA ainda não calibrada com a base real (briefing v2 de 25/11, seções 2, 8 e 13).
 * A nota integrada e as classes A1–C NÃO substituem o VSCS, o Tier ICP nem a regra CQ-1, e não autorizam
 * abordagem: elegibilidade e contatos seguem o contrato oficial.
 */

export const VERSAO_MODELO = 'integrado-experimental-1' as const;
// 1.2 (28/11): Clima ancorado no neutro (ver ModoClima); 1.1: Clima com peso 0,5
export const SELO_MODELO = 'Modelo 2 · ICP em camadas · hotspot ≥ 4 e sweet spot ≥ 3,5 · Clima ±0,25 · classifica com 3 de 4';
export const seloModelo = (modo: ModoClima, modelo: ModeloPrioridade = MODELO_PADRAO) =>
  modelo === 'v2'
    ? SELO_MODELO
    : modo === 'ancorado'
      ? 'Modelo experimental 1.2 · Clima ajusta até ±0,25 · classifica com 3 de 4 · limites ainda não calibrados'
      : 'Modelo experimental 1.1 · Clima com peso 0,5 · classifica com 3 de 4 · limites ainda não calibrados';

export type Dimensao = 'icp' | 'sinais' | 'clima' | 'oportunidadeDigital';
export const DIMENSOES: Dimensao[] = ['icp', 'sinais', 'clima', 'oportunidadeDigital'];
export const ROTULO_DIMENSAO: Record<Dimensao, string> = {
  icp: 'ICP',
  sinais: 'Sinais',
  clima: 'Clima do setor',
  oportunidadeDigital: 'Oportunidade digital',
};
export const ROTULO_CURTO: Record<Dimensao, string> = { icp: 'ICP', sinais: 'Sinais', clima: 'Clima', oportunidadeDigital: 'Digital' };
export const PERGUNTA_DIMENSAO: Record<Dimensao, string> = {
  icp: 'Esta empresa é um bom cliente para a Velora?',
  sinais: 'Há fatos que justificam uma conversa agora?',
  clima: 'O contexto do setor favorece investimento e mudança?',
  oportunidadeDigital: 'Há espaço relevante e viável para melhorar aquisição e conversão?',
};

/** Comparação de limites com tolerância fixa (proteção de ponto flutuante, não arredondamento). */
export const TOLERANCIA = 1e-9;

/** Pesos: iguais, com o Clima pela metade (decisão de Bernardo, 27/11: menos rigor com o Clima). */
export const PESOS: Record<Dimensao, number> = { icp: 1, sinais: 1, clima: 0.5, oportunidadeDigital: 1 };

/**
 * Como o Clima entra na nota integrada (decisão de Bernardo, 28/11):
 * - 'ancorado' (padrão): a nota é a média de ICP, Sinais e Digital, e o Clima AJUSTA essa média em até ±0,25
 *   (cada ponto de Clima acima ou abaixo de 3 vale 0,25; neutro não muda nada). A nota do Clima é o clima composto
 *   (contexto 35% + pulso das empresas 65%) relativo à média da base; conta contra a maré não fica abaixo de 3.
 * - 'media': o cálculo anterior, Clima do contexto (3 + 2·S) com peso 0,5 na média.
 * O interruptor é a variável RADAR_CLIMA_NA_NOTA=media no servidor: volta ao cálculo anterior sem mudar dados.
 */
export type ModoClima = 'ancorado' | 'media';
export const MODO_CLIMA_PADRAO: ModoClima = 'ancorado';
export const modoClimaDoAmbiente = (v?: string | null): ModoClima => (v === 'media' ? 'media' : MODO_CLIMA_PADRAO);
export const TETO_AJUSTE_CLIMA = 0.25;
/** ajuste da nota integrada pelo Clima no modo ancorado: (nota − 3) / 4, limitado a ±0,25 */
export const ajusteClima = (notaClima: number) => Math.min(TETO_AJUSTE_CLIMA, Math.max(-TETO_AJUSTE_CLIMA, (notaClima - 3) / 4));

export type Classe = 'A1' | 'A2' | 'B1' | 'B2' | 'C';
export const CLASSES: Classe[] = ['A1', 'A2', 'B1', 'B2', 'C'];

/**
 * Modelo de prioridade (decisão de Bernardo, 29/11): 'v2' é o padrão; 'anterior' volta às regras de 27/11 (ICP por
 * Tier A/B/C, Digital pela régua de espaço, sweet spot a partir de 4,0 com Sinais ≥ 3). Interruptor no servidor:
 * RADAR_MODELO_PRIORIDADE=anterior.
 */
export type ModeloPrioridade = 'v2' | 'anterior';
export const MODELO_PADRAO: ModeloPrioridade = 'v2';
export const modeloDoAmbiente = (v?: string | null): ModeloPrioridade => (v === 'anterior' ? 'anterior' : MODELO_PADRAO);

type Regras = {
  C: { icpAbaixoDe: number; notaAbaixoDe: number };
  A1: { nota: number; minimos: Record<Dimensao, number> };
  A2: { nota: number; minimos: Record<Dimensao, number> };
  B1: { nota: number };
};
/**
 * Regras do modelo 2 (29/11), na ordem em que são aplicadas; valem com as quatro dimensões ou com três.
 * - Sweet spot (A1 ou A2): nota ≥ 3,5 com ICP ≥ 4, Sinais ≥ 2 (ao menos um fato real) e Digital ≥ 3 ("passou de ano").
 * - Hotspot (abordar agora): dentro do sweet spot, nota ≥ 4 com Sinais ≥ 3 (HOTSPOT abaixo).
 * - A1 (topo): nota ≥ 4,5 com Sinais ≥ 4. Clima sem mínimo (é contexto).
 */
export const REGRAS: Regras = {
  C: { icpAbaixoDe: 3, notaAbaixoDe: 2.5 },
  A1: { nota: 4.5, minimos: { icp: 4, sinais: 4, clima: 1, oportunidadeDigital: 3 } },
  A2: { nota: 3.5, minimos: { icp: 4, sinais: 2, clima: 1, oportunidadeDigital: 3 } },
  B1: { nota: 3.25 },
};
/** Hotspot: a parte do sweet spot pronta para abordar agora (nota ≥ 4 e Sinais ≥ 3). */
export const HOTSPOT = { nota: 4.0, minimos: { icp: 4, sinais: 3, clima: 1, oportunidadeDigital: 3 } as Record<Dimensao, number> };
/** Regras anteriores (27/11): sweet spot a partir de 4,0 com Sinais ≥ 3. Usadas no interruptor e na comparação. */
export const REGRAS_ANTERIOR: Regras = {
  C: { icpAbaixoDe: 3, notaAbaixoDe: 2.5 },
  A1: { nota: 4.5, minimos: { icp: 4, sinais: 4, clima: 1, oportunidadeDigital: 3 } },
  A2: { nota: 4.0, minimos: { icp: 4, sinais: 3, clima: 1, oportunidadeDigital: 3 } },
  B1: { nota: 3.25 },
};
export const regrasDo = (m: ModeloPrioridade) => (m === 'anterior' ? REGRAS_ANTERIOR : REGRAS);

/**
 * Sweet spot = A1 ou A2 (decisão D2 de Bernardo, 26/11). A entrada no sweet spot segue as regras de A2; A1 é o
 * topo, com a maior convergência. Candidata = uma dimensão faltando e A2 ainda alcançável.
 */
export const SWEET_SPOT: Classe[] = ['A1', 'A2'];
export const ENTRADA_SWEET_SPOT = 'A2' as const;

export const LEITURA_CLASSE: Record<Classe, string> = {
  A1: 'Sweet spot, topo: maior convergência',
  A2: 'Sweet spot: alta prioridade',
  B1: 'Boa conta para desenvolvimento',
  B2: 'Monitorar ou validar antes de priorizar',
  C: 'Baixa prioridade no modelo integrado',
};

/** Atalhos de visão (experimentais). */
export const ATALHOS = {
  bomEncaixeTimingFraco: { icpMin: 4, sinaisAbaixoDe: 3 },
  timingForteEncaixeDuvidoso: { sinaisMin: 4, icpAbaixoDe: 4 },
  pertoDoSweetSpot: { criteriosEntrada: 4 },
} as const;

/**
 * Como cada eixo vira nota de 1 a 5 (origem → escala). "documentado" = transformação definida pela própria
 * escala do método; "proposto" = normalização sugerida aqui, experimental, à espera de decisão (D5/D6);
 * "indisponivel" = sem dado por conta hoje. Nada que não esteja aqui entra no cálculo.
 */
export const ORIGEM = {
  icp: {
    campoOrigem: 'ICP em camadas (lib/icp-camadas.ts): filtros, tese, dores e tamanho, sobre a requalificação e as revisões do snapshot',
    escalaOriginal: 'Níveis A1 / A2 / B1 / B2 / C (modelo anterior: Tier A / B / C de data/icp.json)',
    transformacao: 'A1 → 5 · A2 → 4,5 · B1 → 4 · B2 → 3,5 · C → 2,5 (29/11) · anterior: A → 5 · B → 3 · C → 2',
    mapeamento: 'documentado' as const,
    nota: { A: 5, B: 3, C: 2 } as Record<string, number>,
    notaNivel: { A1: 5, A2: 4.5, B1: 4, B2: 3.5, C: 2.5 } as Record<string, number>,
  },
  sinais: {
    campoOrigem: 'conta.score (= v2.vscs, na versão do motor gravada no snapshot: scoreVersao)',
    escalaOriginal: '0–100 (só fatos observados; o ICP não muda o número)',
    transformacao: '1 + 4 × VSCS / 100',
    mapeamento: 'documentado' as const,
  },
  clima: {
    campoOrigem: 'data/clima.json: vertical do Clima ligada à conta pelo código de especialização (ESP01–ESP20; sem código, Generalista = macro)',
    escalaOriginal: 'Nível S de −1 a +1 (40% macro, 45% setorial, 15% notícias): avaliação editorial da Velora sobre indicadores com data e fonte',
    transformacao: '3 + 2 × S (neutro = 3, melhor = 5, pior = 1)',
    mapeamento: 'documentado' as const,
    motivo: 'Edição do Clima mais antiga que a validade ou sem vertical para a conta.',
    validadeDias: 21, // edição semanal: três semanas sem atualizar e o eixo sai do cálculo
  },
  oportunidadeDigital: {
    campoOrigem: 'data/aquisicao.json (auditoria web), ligado à conta pelo domínio',
    escalaOriginal: 'Nível de maturidade observável L1–L4 (lib/aquisicao-maturidade.ts)',
    transformacao: 'Viabilidade (29/11): L1 → 3 · L2, L3 e L4 → 4. A aquisição fraca (L1) passa a ser dor do ICP, não penalidade. Anterior: L1 → 2 · L2 → 4 · L3 → 4 · L4 → 3',
    mapeamento: 'proposto' as const,
    nota: { 1: 2, 2: 4, 3: 4, 4: 3 } as Record<number, number>, // modelo anterior (27/11): régua de espaço
    notaViabilidade: { 1: 3, 2: 4, 3: 4, 4: 4 } as Record<number, number>, // modelo 2 (29/11): há o mínimo para operar?
    /** validade proposta para a auditoria web; mais antiga que isso, mostra a nota mas não entra no cálculo */
    validadeDias: 135, // decisão D7 (26/11): um trimestre e meio
  },
};

/** Política para VSCS ainda não certificado pelo motor (scorePendente): entra no cálculo, com pendência visível. */
export const SINAIS_PENDENTES_ENTRAM = true;

/** O que resolveria a dimensão faltante (investigação acionável). */
export const EVIDENCIA_NECESSARIA: Record<Dimensao, string> = {
  icp: 'Classificar o Tier ICP da conta pelas regras de data/icp.json (ramo, sede, faturamento).',
  sinais: 'Rodar o VSCS sobre a conta (fatos datados com fonte).',
  clima: 'Nota do Clima para o setor da conta, com a vertical do Clima ligada ao setor da conta.',
  oportunidadeDigital: 'Auditoria web do domínio (mensuração, mídia, captação e CRM observáveis).',
};
