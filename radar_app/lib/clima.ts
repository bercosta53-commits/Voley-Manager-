import type { Base, Conta } from './tipos';
import { diasEntre } from './utils';

/**
 * Aba Clima: o mercado abrindo ou fechando janelas por vertical (especialização do ICP).
 *
 * Nível S de cada vertical = 0,40 × macro + 0,45 × driver setorial + 0,15 × notícias; o macro é a média dos
 * z-scores dos blocos (juros, inflação, câmbio…) ponderada pela sensibilidade da vertical a cada um. A
 * Generalista segue só o macro (é o "Clima Brasil"). Estados: Bom ≥ +0,25, Ruim ≤ −0,25, Neutro entre os
 * dois; Instável indica sinais divergentes. O arquivo data/clima.json guarda a avaliação editorial;
 * contas, tier e VSCS vêm da base.
 */

export type EstadoClima = 'Bom' | 'Neutro' | 'Ruim' | 'Instável';
export const ESTADOS_CLIMA: EstadoClima[] = ['Bom', 'Neutro', 'Instável', 'Ruim'];
export const ICONE_CLIMA: Record<EstadoClima, string> = { Bom: '↗', Neutro: '→', Ruim: '↘', Instável: '≈' };
/** cores pelos tokens do Radar: bom = verde, neutro = cinza, ruim = vermelho fosco, instável = âmbar */
export const COR_CLIMA: Record<EstadoClima, string> = {
  Bom: 'var(--vr-ok)',
  Neutro: 'var(--vr-text-3)',
  Ruim: 'var(--vr-risk)',
  Instável: 'var(--vr-warm)',
};
export const FUNDO_CLIMA: Record<EstadoClima, string> = {
  Bom: 'var(--vr-ok-bg)',
  Neutro: 'var(--vr-surface-3)',
  Ruim: 'var(--vr-risk-bg)',
  Instável: 'var(--vr-warm-bg)',
};

/** Setor atingido por um movimento macro: quem é (vertical, família ou ramo de TI) e por quê. */
export interface SetorImpactado {
  rotulo: string;
  efeito: 'negativo' | 'positivo';
  porque: string;
  filtro: { verticais?: string[]; familias?: string[]; ramos?: string[] };
}

export interface Indicador {
  rotulo: string;
  valor: string;
  delta: string;
  tom: 'bom' | 'ruim' | 'atencao';
  cor: 'bom' | 'ruim' | 'atencao' | 'neutro';
  /** vazia quando não há série (só o número do dia) */
  serie: number[];
  faixa: [number, number];
  nota: string;
  fonte: string;
  fonteUrl?: string;
  setores?: SetorImpactado[];
}

interface FonteClima { nome: string; url: string }

export interface DadosClima {
  atualizadoEm: string;
  indicadoresEmDia: [number, number];
  simulado: boolean;
  historicoMedido?: boolean;
  /** false: a edição inteira não entra na nota integrada (em revisão). Ausente ou true: entra. */
  elegivelNotaIntegrada?: boolean | null;
  metodo?: string;
  brasil: { nota: string; delta30: number; estado: EstadoClima; fatorClima: number; contasEmMercadoTri: string; baseEmMercado: string };
  blocos: string[];
  z: number[];
  pesos: { macro: number; setorial: number; noticias: number };
  limiares: { bom: number; ruim: number };
  indicadores: Indicador[];
  /** eleições (Brasil e EUA) e bolsas: dados reais com fonte */
  politicaBolsa?: Indicador[];
  agenda: { d: string; t: string }[];
  marcos: { semanasAtras: number; rotulo: string }[];
  jogadas: Record<string, string>;
  verticais: {
    id: string;
    nome: string;
    codigos: string[];
    sens: number[];
    setorial: number;
    noticias: number;
    delta30: number;
    estado: EstadoClima;
    confianca: string;
    desde: string;
    jogada: string;
    porque: string;
    acao?: string;
    fontes?: FonteClima[];
    /** false: esta vertical não entra na nota integrada (em revisão). Ausente ou true: entra. */
    elegivelNotaIntegrada?: boolean | null;
  }[];
}

export interface Vertical {
  id: string;
  nome: string;
  codigos: string[];
  estado: EstadoClima;
  /** nível do clima, −1 a +1 */
  S: number;
  delta30: number;
  macro: number;
  setorial: number;
  noticias: number;
  sens: number[];
  /** contribuição de cada bloco macro para o macro da vertical */
  contrib: number[];
  confianca: string;
  desde: string;
  jogada: string;
  jogadaTexto: string;
  porque: string;
  fontes?: FonteClima[];
  /** da base */
  contas: number;
  tierA: number;
  /** Contas A/B, cobertura do VSCS puro e média entre as contas com score válido. */
  intensidade: IntensidadeComercial;
  quentes: Pick<Conta, 'id' | 'nome' | 'tier' | 'score' | 'dominio'>[];
  /** contas com fato de crescimento (30 dias) numa vertical Ruim ou Instável */
  contraMare: number;
  /** semanas, a mais antiga primeiro; a última é hoje */
  serie(semanas: number): number[];
}

export interface Clima {
  dados: DadosClima;
  /** contas da base, para abrir as empresas de um setor impactado */
  contas: Conta[];
  brasilS: number;
  verticais: Vertical[];
}

export interface IntensidadeComercial {
  contasICP: number;
  comScore: number;
  soma: number;
  media: number | null;
  comSinal: number;
}

/** VSCS puro, sem multiplicador do clima. Zero é dado válido; ausência de score não é zero. */
export function intensidadeComercial(contas: Pick<Conta, 'tier' | 'icp' | 'v2'>[]): IntensidadeComercial {
  const icp = contas.filter(c => ['A', 'B'].includes(c.icp?.tier ?? c.v2?.tier ?? c.tier));
  const scores = icp.map(c => c.v2?.vscs).filter((s): s is number => typeof s === 'number' && Number.isFinite(s) && s >= 0 && s <= 100);
  const soma = scores.reduce((a, b) => a + b, 0);
  return { contasICP: icp.length, comScore: scores.length, soma, media: scores.length ? soma / scores.length : null, comSinal: scores.filter(s => s > 0).length };
}

/** Referência relativa: média de todas as contas A/B avaliadas da base, não média de médias. */
export function referenciaComercial(verticais: Pick<Vertical, 'intensidade'>[]): number | null {
  const n = verticais.reduce((s, v) => s + v.intensidade.comScore, 0);
  return n ? verticais.reduce((s, v) => s + v.intensidade.soma, 0) / n : null;
}

export function quadranteComercial(S: number, media: number | null, referencia: number | null, bom: number): string {
  if (media === null || referencia === null) return 'Sem avaliação comercial';
  const alta = media > 0 && media >= referencia;
  return S >= bom ? (alta ? 'Sweet spot' : 'Mercado latente') : (alta ? 'Contramão' : 'Baixa prioridade');
}

const CATEGORIAS_CRESCIMENTO = new Set(['expansao', 'contratacao', 'lideranca', 'estrategia']);

/** Pseudoaleatório estável por vertical (a mesma vertical desenha sempre a mesma história). */
function semente(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
  return h / 997;
}

export function estadoNaSemana(s: number, v: Pick<Vertical, 'estado' | 'S'>, semanasAtras: number, lim: DadosClima['limiares']): EstadoClima {
  if (v.estado === 'Instável' && semanasAtras < 2) return 'Instável';
  if (v.estado === 'Instável' && Math.abs(s - v.S) > 0.08 && semanasAtras < 6) return 'Instável';
  if (s >= lim.bom) return 'Bom';
  if (s <= lim.ruim) return 'Ruim';
  return 'Neutro';
}

/** Nível S da vertical (−1 a +1): 40% macro (sensibilidade × blocos), 45% setorial, 15% notícias; GEN segue o macro. */
export function nivelVertical(dados: Pick<DadosClima, 'z' | 'pesos'>, r: DadosClima['verticais'][number]): { S: number; macro: number; contrib: number[] } {
  const den = r.sens.reduce((a, b) => a + Math.abs(b), 0) || 1;
  const contrib = r.sens.map((s, i) => (s * (dados.z[i] ?? 0)) / den);
  const macro = contrib.reduce((a, b) => a + b, 0);
  const S = r.id === 'GEN' ? macro : dados.pesos.macro * macro + dados.pesos.setorial * r.setorial + dados.pesos.noticias * r.noticias;
  return { S, macro, contrib };
}

/** Vertical do Clima de uma conta, pelo código de especialização (ESP01–ESP20); sem código, a Generalista (GEN). */
/** O Clima desta vertical pode entrar na nota integrada: nem a edição nem a vertical estão marcadas como em revisão. */
export const climaElegivel = (dados: Pick<DadosClima, 'elegivelNotaIntegrada'>, v: { elegivelNotaIntegrada?: boolean | null }) =>
  dados.elegivelNotaIntegrada !== false && v.elegivelNotaIntegrada !== false;

export function verticalDaConta<V extends { id: string; codigos: string[] }>(verticais: V[], codigo?: string | null): V | undefined {
  return verticais.find(v => v.codigos.includes(codigo || 'GEN')) ?? verticais.find(v => v.id === 'GEN');
}

export function calcularClima(dados: DadosClima, base: Base): Clima {
  const dataClima = dados.atualizadoEm.slice(0, 10);
  const hoje = dataClima > base.geradoEm ? dataClima : base.geradoEm;
  const crescendo = new Set(
    base.sinais.filter(s => {
      const dias = diasEntre(s.data, hoje);
      return s.categoria && CATEGORIAS_CRESCIMENTO.has(s.categoria) && dias >= 0 && dias <= 30;
    }).map(s => s.contaId),
  );
  const contasDe = (id: string) => base.contas.filter(c => verticalDaConta(dados.verticais, c.especializacao?.codigo)?.id === id);

  const verticais: Vertical[] = dados.verticais.map(r => {
    const { S, macro, contrib } = nivelVertical(dados, r);
    const cs = contasDe(r.id);
    const ruimOuInstavel = r.estado === 'Ruim' || r.estado === 'Instável';
    const k = semente(r.id) * 6.28;
    const v: Vertical = {
      id: r.id,
      nome: r.nome,
      codigos: r.codigos,
      estado: r.estado,
      S,
      delta30: r.delta30,
      macro,
      setorial: r.setorial,
      noticias: r.noticias,
      sens: r.sens,
      contrib,
      confianca: r.confianca,
      desde: r.desde,
      jogada: r.jogada,
      jogadaTexto: r.acao ?? dados.jogadas[r.jogada] ?? '',
      porque: r.porque,
      fontes: r.fontes,
      contas: cs.length,
      tierA: cs.filter(c => (c.icp?.tier ?? c.v2?.tier ?? c.tier) === 'A').length,
      intensidade: intensidadeComercial(cs),
      quentes: [...cs]
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map(c => ({ id: c.id, nome: c.nome, tier: c.tier, score: c.score, dominio: c.dominio })),
      contraMare: ruimOuInstavel ? cs.filter(c => crescendo.has(c.id)).length : 0,
      // história semanal reconstruída do nível e da direção (simulada até o motor gravar o histórico)
      serie(semanas: number) {
        if (dados.historicoMedido === false) return [];
        const out: number[] = [];
        for (let t = 0; t < semanas; t++) {
          const atras = semanas - 1 - t;
          const oscila = Math.sin(t * 0.8 + k) * (r.estado === 'Instável' ? 0.09 : 0.04);
          out.push(Math.max(-1, Math.min(1, S - r.delta30 * (atras / 4.3) * 0.55 + oscila * Math.min(1, atras / 3))));
        }
        out[semanas - 1] = S;
        return out;
      },
    };
    return v;
  });
  const brasilS = verticais.find(v => v.id === 'GEN')?.S ?? 0;
  return { dados, brasilS, verticais, contas: base.contas };
}

/** −0,28 / +0,25: duas casas, vírgula e sinal sempre visível. */
export function fmtClima(x: number, casas = 2) {
  return `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(casas).replace('.', ',')}`;
}

/** Contas da base que caem num setor impactado (vertical, família ou ramo), da mais quente para a mais fria. */
export function contasDoSetor(contas: Conta[], s: SetorImpactado) {
  const { verticais = [], familias = [], ramos = [] } = s.filtro;
  return contas
    .filter(
      c =>
        verticais.includes(c.especializacao?.codigo ?? 'GEN') ||
        (c.ramoTI?.familia && familias.includes(c.ramoTI.familia)) ||
        (c.ramoTI?.nome && ramos.includes(c.ramoTI.nome)),
    )
    .sort((a, b) => b.score - a.score);
}
