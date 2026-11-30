import { clusterEstrategico } from './cluster-estrategico';
import { pontosDe } from './utils';
import { memoPorBase } from './memoria';
import type { Base } from './tipos';
import { analisarConta, NIVEIS, type DadosAquisicao } from './aquisicao-maturidade';
import { dimensaoClima, dimensaoDigital, dimensaoIcp, dimensaoSinais, type AuditoriaDigital, type ClimaDaConta, type PulsoDaConta } from './prioridade';
import { climaElegivel, nivelVertical, verticalDaConta, type DadosClima } from './clima';
import { leituraPulso } from './clima-pulso';
import { modoClimaDoAmbiente } from './prioridade-config';
import { DIMENSOES, modeloDoAmbiente, type ModoClima, type ModeloPrioridade } from './prioridade-config';
import { icpPorCamadas, resumirCamadas, type IcpCamadas, type ResumoCamadas } from './icp-camadas';
import type { RegrasIcp } from './icp';
import { compactarDimensao, expandirLinhas, type LinhaTransporte } from './prioridade-transporte';

/**
 * Monta as linhas da tela Prioridade de contas no servidor: só o que a tela usa, em vez da base inteira
 * (o navegador recebe uma linha curta por conta). A Oportunidade digital vem da auditoria web, ligada pelo domínio.
 */
const dominio = (d?: string) => (d ?? '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');

/**
 * Fonte da Oportunidade digital: o Atlas de aquisição do snapshot privado (payload.aquisicaoAtlas, a mesma fonte da
 * tela Aquisição) quando existe; sem ele, o arquivo público do repositório.
 */
export function fonteAquisicao(base: Base, arquivo: DadosAquisicao): DadosAquisicao {
  const atlas = (base as Base & { aquisicaoAtlas?: DadosAquisicao }).aquisicaoAtlas;
  return atlas?.accounts?.length ? atlas : arquivo;
}

/** Auditorias por domínio e por id da conta ("id:<id>"): o Atlas usa o id da base; o arquivo antigo, só o domínio. */
export function auditoriasPorDominio(dados: DadosAquisicao): Map<string, AuditoriaDigital> {
  const m = new Map<string, AuditoriaDigital>();
  for (const c of dados.accounts) {
    const a = analisarConta(c);
    const nivel = NIVEIS.find(n => n.nivel === a.nivel);
    const auditoria: AuditoriaDigital = {
      nivel: a.nivel,
      confianca: a.confianca,
      dataReferencia: c.lastScannedAt ?? dados.lastUpdated ?? null,
      fonte: c.evidence || null,
      resumo: nivel ? `L${a.nivel} · ${nivel.titulo}` : 'Não classificada',
    };
    if (c.domain) m.set(dominio(c.domain), auditoria);
    if (c.id) m.set(`id:${c.id}`, auditoria);
  }
  return m;
}

/** Clima por código de especialização, já com o nível S calculado uma vez por vertical. */
export function climaPorCodigo(dados: DadosClima | null | undefined): (codigo?: string | null) => ClimaDaConta | null {
  if (!dados?.verticais?.length) return () => null;
  const verticais = dados.verticais.map(v => ({ ...v, S: nivelVertical(dados, v).S }));
  const data = dados.atualizadoEm.slice(0, 10);
  return codigo => {
    const v = verticalDaConta(verticais, codigo);
    return v ? { nome: v.nome, estado: v.estado, S: v.S, confianca: v.confianca, dataReferencia: data, fontes: v.fontes, elegivel: climaElegivel(dados, v) } : null;
  };
}

export function linhasPrioridade(
  base: Base,
  auditorias: Map<string, AuditoriaDigital>,
  agora: Date,
  climaDe: (codigo?: string | null) => ClimaDaConta | null = () => null,
  /** Clima na nota: com o pulso das contas (lib/clima-pulso.ts) e o modo; sem pulso, o cálculo anterior */
  {
    pulsoDe,
    modoClima = 'media',
    modelo = 'anterior',
    icpDe,
  }: { pulsoDe?: (contaId: string) => PulsoDaConta | null; modoClima?: ModoClima; modelo?: ModeloPrioridade; icpDe?: (contaId: string) => IcpCamadas | null } = {},
): LinhaTransporte[] {
  const fatos = new Map<string, Base['sinais']>();
  for (const s of base.sinais) if (s.tipo !== 'noticia_setorial' && !s.exemplo) fatos.set(s.contaId, [...(fatos.get(s.contaId) ?? []), s]);
  return base.contas.map(c => {
    const daConta = (fatos.get(c.id) ?? []).sort((a, b) => pontosDe(b.pontos) - pontosDe(a.pontos));
    const forte = daConta[0];
    const dims = {
      icp: dimensaoIcp(c, modelo === 'v2' ? icpDe?.(c.id) : null),
      sinais: dimensaoSinais(c, daConta.map(s => ({ data: s.data, url: s.url, fonte: s.fonte }))),
      clima: dimensaoClima(climaDe(c.especializacao?.codigo), agora, pulsoDe?.(c.id)),
      oportunidadeDigital: dimensaoDigital(auditorias.get(`id:${c.id}`) ?? auditorias.get(dominio(c.dominio)), agora, modelo),
    };
    return {
      contaId: c.id,
      nome: c.nome,
      outrosNomes: [c.razaoSocial].filter((x): x is string => !!x && x !== c.nome),
      setor: c.ramoTI?.nome ?? (c.segmento || null),
      verticalMercado: c.especializacao?.nome?.trim() || null,
      clusterEstrategico: clusterEstrategico(c),
      uf: c.uf ?? '',
      tier: c.icp?.tier ?? c.tier ?? '',
      evidencia: forte ? { texto: forte.sinal || forte.porQueAgora || forte.rotulo, fonte: forte.fonte || null, url: /^https?:\/\//i.test(forte.url) ? forte.url : null, data: forte.data } : null,
      acaoOficial: c.acaoRecomendada ?? null,
      acaoDaMatriz: !!c.acaoDaMatriz,
      dims: Object.fromEntries(DIMENSOES.map(d => [d, compactarDimensao(d, dims[d])])) as LinhaTransporte['dims'],
      ...(modoClima !== 'media' && { modoClima }),
      ...(modelo !== 'anterior' && { modelo }),
    };
  });
}

/**
 * Como o Clima entra na prioridade, decidido no servidor: modo pela variável RADAR_CLIMA_NA_NOTA (padrão:
 * ancorado) e o pulso de cada conta. Sem crescimento de equipe na base para medir o pulso, volta ao cálculo
 * anterior ('media'), para não ajustar a nota com um Clima que não foi medido.
 */
export function climaNaPrioridade(base: Base, dados: DadosClima | null | undefined, variavel = process.env.RADAR_CLIMA_NA_NOTA) {
  const modo = modoClimaDoAmbiente(variavel);
  if (modo === 'media' || !dados?.verticais?.length) return { modoClima: 'media' as const };
  const leitura = leituraPulso(
    base as unknown as Parameters<typeof leituraPulso>[0],
    dados.verticais.map(v => ({ id: v.id, nome: v.nome, codigos: v.codigos, S: nivelVertical(dados, v).S })),
  );
  if (!leitura.disponivel) return { modoClima: 'media' as const };
  return { modoClima: modo, pulsoDe: (id: string) => leitura.porConta[id] ?? null };
}

/**
 * Tudo o que o servidor decide sobre a prioridade, num lugar só: o modelo (RADAR_MODELO_PRIORIDADE; padrão v2),
 * o ICP em camadas (modelo 2) e o Clima na nota (RADAR_CLIMA_NA_NOTA). No modelo anterior, o Clima volta ao peso 0,5.
 */
export function opcoesPrioridade(
  base: Base,
  dadosClima: DadosClima | null | undefined,
  regrasIcp: RegrasIcp,
  auditorias: Map<string, AuditoriaDigital>,
  { modelo: varModelo = process.env.RADAR_MODELO_PRIORIDADE, clima: varClima = process.env.RADAR_CLIMA_NA_NOTA }: { modelo?: string; clima?: string } = {},
) {
  const modelo = modeloDoAmbiente(varModelo);
  if (modelo === 'anterior') return { modelo, ...climaNaPrioridade(base, dadosClima, 'media') };
  const camadas = icpPorCamadas(base, regrasIcp, c => (auditorias.get(`id:${c.id}`) ?? auditorias.get(dominio(c.dominio)))?.nivel ?? null);
  return { modelo, icpDe: (id: string) => camadas[id] ?? null, ...climaNaPrioridade(base, dadosClima, varClima) };
}

/**
 * Linhas da prioridade da base inteira, calculadas uma vez por base na instância (memoPorBase): Radar, Sinais,
 * Contas e a página da conta usam o mesmo resultado em vez de recalcular as 348 contas a cada requisição.
 */
export const linhasDaBase = memoPorBase((base: Base, dadosAquisicao: DadosAquisicao, dadosClima: DadosClima, regrasIcp: RegrasIcp): LinhaTransporte[] => {
  const auditorias = auditoriasPorDominio(fonteAquisicao(base, dadosAquisicao));
  return linhasPrioridade(base, auditorias, new Date(), climaPorCodigo(dadosClima), opcoesPrioridade(base, dadosClima, regrasIcp, auditorias));
});

/**
 * Prioridade integrada de cada conta (a mesma do Radar), só o que vira filtro em outras telas: hotspot ou sweet spot.
 * Calculada no servidor, uma vez por base; o navegador recebe só este mapa curto.
 */
export const prioridadePorConta = memoPorBase((base: Base, dadosAquisicao: DadosAquisicao, dadosClima: DadosClima, regrasIcp: RegrasIcp): Record<string, 'hotspot' | 'sweet_spot'> => {
  const out: Record<string, 'hotspot' | 'sweet_spot'> = {};
  for (const l of expandirLinhas(linhasDaBase(base, dadosAquisicao, dadosClima, regrasIcp))) if (l.visao.situacaoSweetSpot === 'sweet_spot') out[l.contaId] = l.visao.hotspot ? 'hotspot' : 'sweet_spot';
  return out;
});

/** ICP em camadas da base inteira (o mesmo da prioridade do Radar, com o nível do Atlas para a dor de aquisição). */
export const resumoIcpCamadas = memoPorBase((base: Base, dadosAquisicao: DadosAquisicao, regrasIcp: RegrasIcp): ResumoCamadas => {
  const auditorias = auditoriasPorDominio(fonteAquisicao(base, dadosAquisicao));
  return resumirCamadas(icpPorCamadas(base, regrasIcp, c => (auditorias.get(`id:${c.id}`) ?? auditorias.get(dominio(c.dominio)))?.nivel ?? null));
});
