// Modelo 2 da prioridade (29/11): ICP em camadas, hotspot ≥ 4 e sweet spot ≥ 3,5, Digital como viabilidade.
// Casos ilustrativos, não empresas reais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { icpPorCamadas, NOTA_NIVEL, resumoIcp, pendenciasIcp } from '../../lib/icp-camadas.ts';
import { classificar, dimensaoDigital, dimensaoIcp, visaoIntegrada } from '../../lib/prioridade.ts';
import { REGRAS, REGRAS_ANTERIOR, modeloDoAmbiente } from '../../lib/prioridade-config.ts';
import { compactarDimensao, expandirLinhas } from '../../lib/prioridade-transporte.ts';
import { opcoesPrioridade } from '../../lib/prioridade-linhas.ts';

const regras = { regiao: ['SP', 'PR', 'SC', 'RS'], ramosPrincipais: ['SV07'], ramosSecundarios: ['SW03'], ramosFora: ['SW05'], especializacoesExcluidas: ['ESP16'], portesAbaixo: ['Me', 'Epp'], faturamentoAlvo: '' };
const conta = (id, extra = {}) => ({
  id, nome: id, uf: 'SP', tier: 'B', icp: { tier: 'B', motivos: [] }, comite: [], ramoTI: { codigo: 'SV07', nome: 'Outsourcing de Tecnologia' },
  modeloNegocio: 'servico', funcionarios: 120, oQueFaz: '', segmento: '', especializacao: null, ...extra,
});
const base = (contas, extra = {}) => ({ geradoEm: '2026-11-28', atualizadoEm: '2026-11-28', contas, sinais: [], fontes: [], ...extra });

test('filtros (C): consumo, região, porte ME/EPP; Martech não é B2C', () => {
  const r = icpPorCamadas(
    base([
      conta('consumo', { ramoTI: { codigo: 'SW05', nome: 'Aplicativos' } }),
      conta('mg', { uf: 'MG' }),
      conta('exterior', { uf: '', icp: { tier: 'C', motivos: ['Sede corporativa em Lisboa.'] } }),
      conta('epp', { porte: 'Epp' }),
      conta('martech', { especializacao: { codigo: 'ESP16', nome: 'Martech' } }),
    ]),
    regras,
  );
  assert.equal(r.consumo.nivel, 'C');
  assert.equal(r.mg.nivel, 'C');
  assert.equal(r.exterior.nivel, 'C');
  assert.equal(r.epp.nivel, 'C');
  assert.notEqual(r.martech.nivel, 'C');
});

test('tese: serviço com ciclo longo é A2; com dor vira A1; produto de prateleira não entra na tese', () => {
  const r = icpPorCamadas(
    base(
      [
        conta('servico'), // Outsourcing: ciclo longo pela oferta; serviço → customização inferida
        conta('comDor', { comite: [{ nome: 'a', cargo: 'Analista' }, { nome: 'b', cargo: 'Dev' }, { nome: 'c', cargo: 'CTO' }] }),
        conta('prateleira', { ramoTI: { codigo: 'SW03', nome: 'SaaS B2B' }, modeloNegocio: 'produto' }),
      ],
      { revisaoTese: { contas: { prateleira: { entrega: 'prateleira' } } } },
    ),
    regras,
  );
  assert.equal(r.servico.nivel, 'A2');
  assert.equal(r.comDor.nivel, 'A1'); // comitê pesquisado (3+) sem liderança de receita
  assert.deepEqual(r.comDor.dores, ['Área comercial sem liderança de receita']);
  assert.equal(r.prateleira.customizavel, 'contrario');
  assert.ok(['B1', 'B2'].includes(r.prateleira.nivel));
  assert.equal(NOTA_NIVEL.A1, 5);
  assert.equal(NOTA_NIVEL.C, 2.5);
});

test('aquisição L1 é dor; SaaS configurável comprovado entra na tese', () => {
  const r = icpPorCamadas(
    base([conta('saas', { ramoTI: { codigo: 'SW03', nome: 'Software Especializado' }, modeloNegocio: 'produto' })], {
      revisaoTese: { contas: { saas: { entrega: 'configuravel', customizacao: { grau: 'comprovado' }, processoLongo: { grau: 'comprovado' } } } },
    }),
    regras,
    () => 1,
  );
  assert.equal(r.saas.nivel, 'A1');
  assert.deepEqual(r.saas.dores, ['Aquisição desqualificada (L1)']);
});

test('porte: não elimina; acima de R$ 100 mi vira atenção com teto A2; faturamento declarado vence a inferência', () => {
  const comDor = { comite: [{ cargo: 'Analista' }, { cargo: 'Dev' }, { cargo: 'CTO' }] };
  const r = icpPorCamadas(
    base([conta('grande', { funcionarios: 1400, ...comDor }), conta('pequena', { funcionarios: 20, ...comDor }), conta('declarada', { funcionarios: 1400, ...comDor })], {
      revisaoTamanho: { contas: { declarada: { faturamentoDeclarado: [{ valor: 60e6, ano: 2025, tipo: 'realizado', escopo: 'empresa' }, { valor: 900e6, ano: 2025, tipo: 'realizado', escopo: 'grupo' }] } } },
    }),
    regras,
  );
  assert.equal(r.grande.nivel, 'A2');
  assert.equal(r.grande.tamanho.acimaDoTeto, true);
  assert.match(pendenciasIcp(r.grande)[0], /Atenção: porte acima de R\$ 100 mi/);
  assert.equal(r.pequena.nivel, 'A1'); // abaixo do piso não rebaixa
  assert.equal(r.pequena.tamanho.abaixoDoPiso, true);
  assert.equal(r.declarada.tamanho.fonte, 'declarado');
  assert.equal(r.declarada.tamanho.receita, 60e6); // faturamento do grupo não conta
  assert.equal(r.declarada.nivel, 'A1');
  assert.match(resumoIcp(r.declarada, 'A'), /^ICP A1 \(Tier oficial A\)/);
});

test('regras do modelo 2: sweet spot a partir de 3,5 com Sinais ≥ 2; hotspot a partir de 4 com Sinais ≥ 3', () => {
  const N = (icp, sinais, clima, oportunidadeDigital) => ({ icp, sinais, clima, oportunidadeDigital });
  assert.equal(REGRAS.A2.nota, 3.5);
  assert.equal(REGRAS.A2.minimos.sinais, 2);
  assert.equal(classificar(N(4.5, 2.4, 3, 4), 'ancorado', REGRAS), 'A2'); // média 3,63
  assert.equal(classificar(N(4.5, 2.4, 3, 4), 'ancorado', REGRAS_ANTERIOR), 'B1');
  const dim = (nota, extra = {}) => ({ nota, resumo: null, status: 'avaliada', motivoSemNota: null, semAchados: false, entraNoCalculo: true, motivoExclusao: null, dataReferencia: null, fontes: [], pendenciasQualidade: [], ...extra });
  const sweet = visaoIntegrada('s', { icp: dim(4.5, { notaClassica: 3 }), sinais: dim(2.4), clima: dim(3), oportunidadeDigital: dim(4) }, { modoClima: 'ancorado', modelo: 'v2' });
  assert.equal(sweet.situacaoSweetSpot, 'sweet_spot');
  assert.equal(sweet.hotspot, false);
  assert.equal(sweet.classeAnterior, 'B2'); // Tier B (3) no modelo anterior
  const hot = visaoIntegrada('h', { icp: dim(5), sinais: dim(3.2), clima: dim(3), oportunidadeDigital: dim(4) }, { modoClima: 'ancorado', modelo: 'v2' });
  assert.equal(hot.hotspot, true);
  const anterior = visaoIntegrada('s', { icp: dim(4.5, { notaClassica: 3 }), sinais: dim(2.4), clima: dim(3), oportunidadeDigital: dim(4) }, { modelo: 'anterior' });
  assert.equal(anterior.dimensoes.icp.nota, 3); // interruptor: volta ao Tier
  assert.equal(anterior.hotspot, false);
});

test('Digital como viabilidade: L1 = 3 no modelo 2 (régua anterior vai junto); ICP em camadas guarda a nota do Tier', () => {
  const aud = { nivel: 1, confianca: 'adequada', dataReferencia: '2026-11-20', fonte: null, resumo: 'L1' };
  const agora = new Date('2026-11-28T12:00:00Z');
  assert.equal(dimensaoDigital(aud, agora, 'v2').nota, 3);
  assert.equal(dimensaoDigital(aud, agora, 'v2').notaClassica, 2);
  assert.equal(dimensaoDigital(aud, agora).nota, 2);
  const icp = dimensaoIcp({ tier: 'B', icp: { tier: 'B' } }, { nivel: 'A1', nota: 5, filtro: null, customizavel: 'inferencia', processoLongo: 'inferencia', dores: ['x'], tamanho: { receita: null, fonte: null, acimaDoTeto: false, abaixoDoPiso: false }, sedeAVerificar: false });
  assert.equal(icp.nota, 5);
  assert.equal(icp.notaClassica, 3);
  assert.equal(compactarDimensao('icp', icp).notaClassica, 3);
});

test('interruptor: RADAR_MODELO_PRIORIDADE=anterior volta tudo; a linha leva o modelo até o navegador', () => {
  assert.equal(modeloDoAmbiente(undefined), 'v2');
  assert.equal(modeloDoAmbiente('anterior'), 'anterior');
  const b = base([conta('x')]);
  const ant = opcoesPrioridade(b, null, regras, new Map(), { modelo: 'anterior' });
  assert.equal(ant.modelo, 'anterior');
  assert.equal(ant.modoClima, 'media');
  assert.equal(ant.icpDe, undefined);
  const v2 = opcoesPrioridade(b, null, regras, new Map(), { modelo: undefined });
  assert.equal(v2.modelo, 'v2');
  assert.equal(v2.icpDe('x').nivel, 'A2');
  const dims = Object.fromEntries(['icp', 'sinais', 'clima', 'oportunidadeDigital'].map(d => [d, {}]));
  const [l] = expandirLinhas([{ contaId: 'x', nome: 'x', outrosNomes: [], setor: null, uf: 'SP', tier: 'B', evidencia: null, acaoOficial: null, acaoDaMatriz: false, dims, modelo: 'v2' }]);
  assert.equal(l.visao.modelo, 'v2');
});

test('resumo da tela ICP: os níveis somam a base e o C se explica pelos filtros', async () => {
  const { resumirCamadas } = await import('../../lib/icp-camadas.ts');
  const comDor = { comite: [{ cargo: 'Analista' }, { cargo: 'Dev' }, { cargo: 'CTO' }] };
  const r = resumirCamadas(icpPorCamadas(base([conta('a1', comDor), conta('a2'), conta('grande', { funcionarios: 1400 }), conta('mg', { uf: 'MG' }), conta('prat', { ramoTI: { codigo: 'SW03', nome: 'SaaS' }, modeloNegocio: 'produto' })], { revisaoTese: { contas: { prat: { entrega: 'prateleira' } } } }), regras));
  const soma = Object.values(r.porNivel).reduce((s, n) => s + n, 0);
  assert.equal(soma, r.total);
  assert.equal(r.total, 5);
  assert.deepEqual(r.porNivel, { A1: 1, A2: 2, B1: 0, B2: 1, C: 1 });
  assert.deepEqual(r.filtros, [{ filtro: 'Sede fora de SP, PR, SC e RS', n: 1 }]);
  assert.deepEqual(r.dores, [{ dor: 'Área comercial sem liderança de receita', n: 1 }]);
  assert.equal(r.acimaDoTeto, 1);
  assert.equal(r.prateleira, 1);
});
