import { aliviarBase } from '@/lib/casca-dados';
import { lerBase } from '@/lib/dados';
import { TelaContas } from '@/components/contas/contas';
import dados from '@/data/aquisicao.json';
import clima from '@/data/clima.json';
import regrasIcp from '@/data/icp.json';
import type { DadosClima } from '@/lib/clima';
import type { DadosAquisicao } from '@/lib/aquisicao-maturidade';
import type { RegrasIcp } from '@/lib/icp';
import { prioridadePorConta } from '@/lib/prioridade-linhas';

export const metadata = { title: 'Contas' };

export default async function Pagina() {
  const base = await lerBase();
  // prioridade integrada (a mesma do Radar), para o filtro de hotspot e sweet spot
  const prioridade = prioridadePorConta(base, dados as unknown as DadosAquisicao, clima as unknown as DadosClima, regrasIcp as unknown as RegrasIcp);
  // S-1: a lista usa a série (mini-curva) e só o fato mais recente do histórico
  return <TelaContas base={aliviarBase(base, { decomposicao: 'nenhuma', historico: 'mais_recente' })} prioridade={prioridade} />;
}
