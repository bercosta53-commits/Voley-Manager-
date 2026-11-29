/**
 * ICP em quatro camadas (modelo 2, decisão de Bernardo, 29/11). A Velora procura empresas B2B que vendem tecnologia
 * customizável com processos de compra longos.
 *
 * 1. Filtros (C): B2B (app ou marketplace de consumo fica fora; Martech/Adtech são B2B), sede em SP/PR/SC/RS,
 *    atividade de TI, porte ME/EPP na Receita.
 * 2. Tese: entrega customizável (projeto ou produto configurável; SaaS de prateleira não) E processo longo, cada um
 *    com grau de evidência. Fonte, em ordem: payload.revisaoTese (pesquisa registrada) → requalificação 2G →
 *    inferência pelo modelo de negócio, descrição e oferta. O faturamento declarado entra como evidência: receita
 *    alta por pessoa sugere prateleira, moderada sugere projeto.
 * 3. Dores (separam A1 de A2): área comercial desqualificada, aquisição desqualificada (Atlas L1), fundador vendendo,
 *    platô (equipe estagnada ou encolhendo pelo OGI).
 * 4. Tamanho: referência de R$ 10 a 100 mi, NÃO elimina. Acima de R$ 100 mi: atenção e teto A2. Fonte: faturamento
 *    declarado (revisaoTamanho) → requalificação → inferência por funcionários × receita por pessoa do modelo.
 *
 * Níveis: A1 (tese + dor + sede confirmada) · A2 (tese) · B1 (tese parcial) · B2 (tese desconhecida) · C (filtros).
 * Função pura; testes em scripts/tests/icp-camadas.test.mjs. Não altera o Tier oficial gravado.
 */
import type { Base, Conta } from './tipos';
import { prepararContas, type RegrasIcp } from './icp';
import { estadoOgi, resultadosOgi } from './ogi';

export type NivelIcp = 'A1' | 'A2' | 'B1' | 'B2' | 'C';
export type Grau = 'comprovado' | 'declarado' | 'inferencia' | 'indicio' | 'contrario' | 'desconhecido';
const PESO: Record<Grau, number> = { comprovado: 3, declarado: 3, inferencia: 2, indicio: 1, contrario: -1, desconhecido: 0 };
const tem = (g: Grau) => PESO[g] >= 2;

export const NOTA_NIVEL: Record<NivelIcp, number> = { A1: 5, A2: 4.5, B1: 4, B2: 3.5, C: 2.5 };
export const PISO_RECEITA = 10e6;
export const TETO_RECEITA = 100e6;
/** receita por funcionário/ano (central), por modelo: referências de mercado de 29/11 (Brasscom, Stefanini, CI&T, SaaS) */
export const RECEITA_POR_PESSOA = { servico: 170e3, misto: 250e3, produto: 330e3 } as const;
/** receita por pessoa que reforça (≤) ou enfraquece (≥) a tese de customização */
export const LIMITE_CUSTOMIZADO = 220e3;
export const LIMITE_PRATELEIRA = 330e3;

const REGIAO_FORA = /sede (corporativa|legal) (em|na|no)|matriz no exterior/i;
const PEQUENA = /microempresa|\bEPP\b|\bME\b/;
const CUSTOMIZACAO = /implanta|customiz|personaliz|\berp\b|integra[cç]|projeto|consultoria|sob medida|enterprise|corporativ|fábrica de software|outsourcing/i;
const LIDER_RECEITA = /\b(cro|cmo|cco|chief (revenue|marketing|commercial|sales)|vp|vice[- ]presidente|diretor[a]? (comercial|de vendas|de marketing|de receita|de growth)|head (de |of )?(vendas|sales|marketing|growth|comercial|receita|revenue)|gerente (comercial|de vendas|de marketing))\b/i;

export interface IcpCamadas {
  nivel: NivelIcp;
  nota: number;
  /** filtro que levou a C */
  filtro: string | null;
  customizavel: Grau;
  processoLongo: Grau;
  dores: string[];
  tamanho: { receita: number | null; fonte: 'declarado' | 'comprovado' | 'inferido' | null; acimaDoTeto: boolean; abaixoDoPiso: boolean };
  /** a sede ainda não foi confirmada (sem UF) */
  sedeAVerificar: boolean;
}

interface Evidencia { grau?: string }
interface RevisaoTese {
  entrega?: string;
  customizacao?: Evidencia;
  processoLongo?: Evidencia;
  areaComercial?: { situacao?: string };
}
interface RevisaoTamanho {
  receita?: { porte?: string; simples?: { optante?: boolean } };
  faturamentoDeclarado?: { valor?: number; ano?: number; tipo?: string; escopo?: string }[];
}

const grauDe = (s?: string | null): Grau =>
  !s ? 'desconhecido' : /comprovado/.test(s) ? 'comprovado' : /contrario/.test(s) ? 'contrario' : /inferencia/.test(s) ? 'inferencia' : /indicio/.test(s) ? 'indicio' : 'desconhecido';

/** faturamento realizado (ou projeção do ano) declarado pela própria empresa, no máximo 2 anos antes da referência */
function faturamentoDeclarado(rt: RevisaoTamanho | undefined, anoRef: number): number | null {
  const ok = (rt?.faturamentoDeclarado ?? []).filter(
    f => typeof f.valor === 'number' && f.escopo !== 'grupo' && (f.tipo === 'realizado' || f.tipo === 'projecao_ano') && (f.ano ?? 0) >= anoRef - 2,
  );
  ok.sort((a, b) => (b.ano ?? 0) - (a.ano ?? 0) || Number(b.tipo === 'realizado') - Number(a.tipo === 'realizado'));
  return ok[0]?.valor ?? null;
}

export function icpPorCamadas(
  base: Base,
  regras: RegrasIcp,
  nivelAtlas: (c: Conta) => number | null = () => null,
): Record<string, IcpCamadas> {
  const extra = base as unknown as { revisaoTese?: { contas?: Record<string, RevisaoTese> }; revisaoTamanho?: { contas?: Record<string, RevisaoTamanho> } };
  const teses = extra.revisaoTese?.contas ?? {};
  const tamanhos = extra.revisaoTamanho?.contas ?? {};
  const ogi = resultadosOgi(base);
  const anoRef = Number((base.atualizadoEm || base.geradoEm || '2026').slice(0, 4));
  const out: Record<string, IcpCamadas> = {};
  for (const a of prepararContas(base, regras)) {
    const c = a.conta;
    const motivos = (c.icp?.motivos ?? []).join(' ');
    const rq = c.icpEvidencia?.requalificacao2G;
    const rt = teses[c.id];
    const rtm = tamanhos[c.id];
    const g = (k: string) => (rq?.gatilhos as Record<string, { status?: string } | undefined> | undefined)?.[k]?.status;
    const base0 = { customizavel: 'desconhecido' as Grau, processoLongo: 'desconhecido' as Grau, dores: [] as string[], tamanho: { receita: null, fonte: null, acimaDoTeto: false, abaixoDoPiso: false }, sedeAVerificar: !a.uf };
    const filtro =
      a.ramo === 'fora' ? 'Vende ao consumidor (app ou marketplace de consumo)'
      : a.ramo === 'sem' ? 'Atividade fora de TI ou ramo não classificado'
      : (a.uf && !regrasRegiao(regras).includes(a.uf)) || (!a.uf && REGIAO_FORA.test(motivos)) ? 'Sede fora de SP, PR, SC e RS'
      : a.porte === 'abaixo' || PEQUENA.test(motivos) || /^(ME|EPP)$/i.test(rtm?.receita?.porte ?? '') ? 'Porte ME/EPP na Receita'
      : null;
    if (filtro) {
      out[c.id] = { nivel: 'C', nota: NOTA_NIVEL.C, filtro, ...base0 };
      continue;
    }
    // tamanho: declarado → requalificação → funcionários × receita por pessoa do modelo
    const modelo = (c.modeloNegocio ?? 'misto') as keyof typeof RECEITA_POR_PESSOA;
    const declarado = faturamentoDeclarado(rtm, anoRef);
    const fatStatus = rq?.faturamento?.status;
    const receita = declarado ?? (c.funcionarios ? c.funcionarios * (RECEITA_POR_PESSOA[modelo] ?? RECEITA_POR_PESSOA.misto) : null);
    const fonte: IcpCamadas['tamanho']['fonte'] = declarado !== null ? 'declarado' : fatStatus === 'acima' || fatStatus === 'faixa' ? 'comprovado' : receita !== null ? 'inferido' : null;
    const acimaDoTeto = fatStatus === 'acima' || (receita !== null && receita > TETO_RECEITA);
    const abaixoDoPiso = rtm?.receita?.simples?.optante === true || (receita !== null && receita < PISO_RECEITA && fatStatus !== 'acima');
    // tese: customização
    let customizavel: Grau = grauDe(rt?.customizacao?.grau) !== 'desconhecido' ? grauDe(rt?.customizacao?.grau) : grauDe(g('g2'));
    if (rt?.entrega === 'prateleira' && PESO[customizavel] < 3) customizavel = 'contrario';
    if (customizavel === 'desconhecido') {
      customizavel = c.modeloNegocio === 'servico' || c.modeloNegocio === 'misto' ? 'inferencia' : CUSTOMIZACAO.test(`${c.oQueFaz ?? ''} ${c.segmento ?? ''}`) ? 'indicio' : 'desconhecido';
    }
    if (declarado !== null && c.funcionarios) {
      const porPessoa = declarado / c.funcionarios;
      if (porPessoa <= LIMITE_CUSTOMIZADO && PESO[customizavel] < 2 && customizavel !== 'contrario') customizavel = 'inferencia';
      if (porPessoa >= LIMITE_PRATELEIRA && PESO[customizavel] === 2) customizavel = 'indicio';
    }
    // tese: processo longo
    let processoLongo: Grau = grauDe(rt?.processoLongo?.grau) !== 'desconhecido' ? grauDe(rt?.processoLongo?.grau) : grauDe(g('g3'));
    if (processoLongo === 'desconhecido') processoLongo = a.ciclo >= 3 ? 'inferencia' : a.ciclo === 2 ? 'indicio' : 'desconhecido';
    // dores
    const dores: string[] = [];
    const sit = rt?.areaComercial?.situacao;
    if (sit === 'sem_lideranca_receita' || (!sit && c.comite.length >= 3 && !c.comite.some(p => LIDER_RECEITA.test(p.cargo ?? '')))) dores.push('Área comercial sem liderança de receita');
    if (nivelAtlas(c) === 1) dores.push('Aquisição desqualificada (L1)');
    if (sit === 'fundador_vende' || /inferencia|comprovado/.test(g('g4') ?? '')) dores.push('Venda nas mãos do fundador');
    const eo = estadoOgi(ogi[c.id]);
    if (eo === 'estagnado' || eo === 'retracao') dores.push('Platô: equipe estagnada ou encolhendo');
    // nível
    const tese = tem(customizavel) && tem(processoLongo);
    const parcial = tem(customizavel) || tem(processoLongo) || (PESO[customizavel] >= 1 && PESO[processoLongo] >= 1);
    let nivel: NivelIcp = tese && a.uf && dores.length ? 'A1' : tese ? 'A2' : parcial ? 'B1' : 'B2';
    if (acimaDoTeto && nivel === 'A1') nivel = 'A2'; // acima de R$ 100 mi: atenção, nunca sai
    out[c.id] = { nivel, nota: NOTA_NIVEL[nivel], filtro: null, customizavel, processoLongo, dores, tamanho: { receita, fonte, acimaDoTeto, abaixoDoPiso }, sedeAVerificar: !a.uf };
  }
  return out;
}

const regrasRegiao = (r: RegrasIcp) => r.regiao;

const ROTULO_GRAU: Record<Grau, string> = { comprovado: 'comprovada', declarado: 'declarada', inferencia: 'inferida', indicio: 'com indício', contrario: 'contrária', desconhecido: 'sem evidência' };
const ROTULO_GRAU_M: Record<Grau, string> = { comprovado: 'comprovado', declarado: 'declarado', inferencia: 'inferido', indicio: 'com indício', contrario: 'contrário', desconhecido: 'sem evidência' };
const milhoes = (v: number) => `R$ ${Math.round(v / 1e6).toLocaleString('pt-BR')} mi`;

/** Uma linha de leitura do ICP em camadas para a tela. */
export function resumoIcp(x: IcpCamadas, tierOficial?: string | null): string {
  if (x.nivel === 'C') return `ICP C: ${x.filtro}${tierOficial ? ` (Tier oficial ${tierOficial})` : ''}`;
  const partes = [
    `ICP ${x.nivel}${tierOficial ? ` (Tier oficial ${tierOficial})` : ''}`,
    `customização ${ROTULO_GRAU[x.customizavel]}, processo longo ${ROTULO_GRAU_M[x.processoLongo]}`,
    x.dores.length ? `dores: ${x.dores.join(', ').toLowerCase()}` : 'sem dor identificada',
  ];
  if (x.tamanho.receita !== null) partes.push(`porte ${x.tamanho.fonte} ≈ ${milhoes(x.tamanho.receita)}`);
  return partes.join(' · ');
}

/** Pendências visíveis: atenção de porte, tese inferida, sede a verificar. */
export function pendenciasIcp(x: IcpCamadas): string[] {
  const p: string[] = [];
  if (x.tamanho.acimaDoTeto) p.push(`Atenção: porte acima de R$ 100 mi (${x.tamanho.fonte ?? 'inferido'}); ciclo e comitê tendem a ser maiores`);
  if (x.tamanho.abaixoDoPiso) p.push(`Porte possivelmente abaixo de R$ 10 mi (${x.tamanho.fonte ?? 'inferido'})`);
  if (x.nivel !== 'C' && (x.customizavel === 'inferencia' || x.processoLongo === 'inferencia')) p.push('tese inferida: falta comprovar customização e processo longo');
  if (x.sedeAVerificar) p.push('sede a verificar');
  return p;
}

export interface ResumoCamadas {
  total: number;
  porNivel: Record<NivelIcp, number>;
  /** contas A1 por dor (uma conta pode ter mais de uma) */
  dores: { dor: string; n: number }[];
  /** contas C por filtro, da maior para a menor */
  filtros: { filtro: string; n: number }[];
  /** A1/A2 com customização ou processo longo só inferidos */
  teseInferida: number;
  /** contas A2 acima de R$ 100 mi (atenção: o teto as segura em A2) */
  acimaDoTeto: number;
  /** contas com entrega de prateleira (customização contrária) */
  prateleira: number;
}

/** Contagens da tela ICP: cada conta em um nível só, então os níveis somam o total. */
export function resumirCamadas(camadas: Record<string, IcpCamadas>): ResumoCamadas {
  const xs = Object.values(camadas);
  const porNivel: Record<NivelIcp, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C: 0 };
  const dores = new Map<string, number>();
  const filtros = new Map<string, number>();
  for (const x of xs) {
    porNivel[x.nivel]++;
    if (x.nivel === 'A1') for (const d of x.dores) dores.set(d, (dores.get(d) ?? 0) + 1);
    if (x.filtro) filtros.set(x.filtro, (filtros.get(x.filtro) ?? 0) + 1);
  }
  const ordenar = <K extends string>(m: Map<string, number>, k: K) => [...m].map(([v, n]) => ({ [k]: v, n }) as Record<K, string> & { n: number }).sort((a, b) => b.n - a.n);
  const tese = xs.filter(x => x.nivel === 'A1' || x.nivel === 'A2');
  return {
    total: xs.length,
    porNivel,
    dores: ordenar(dores, 'dor'),
    filtros: ordenar(filtros, 'filtro'),
    teseInferida: tese.filter(x => x.customizavel === 'inferencia' || x.processoLongo === 'inferencia').length,
    acimaDoTeto: xs.filter(x => x.nivel === 'A2' && x.tamanho.acimaDoTeto).length,
    prateleira: xs.filter(x => x.nivel !== 'C' && x.customizavel === 'contrario').length,
  };
}
