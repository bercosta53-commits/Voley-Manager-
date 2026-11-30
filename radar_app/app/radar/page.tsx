import { lerBase } from '@/lib/dados';
import dados from '@/data/aquisicao.json';
import clima from '@/data/clima.json';
import type { DadosClima } from '@/lib/clima';
import type { DadosAquisicao } from '@/lib/aquisicao-maturidade';
import { linhasDaBase } from '@/lib/prioridade-linhas';
import regrasIcp from '@/data/icp.json';
import type { RegrasIcp } from '@/lib/icp';
import { TelaPrioridade } from '@/components/prioridade/tela';
import { paraCasca } from '@/lib/casca-dados';

export const metadata = { title: 'Prioridade de contas' };

/** Página principal do Radar: prioridade de contas em quatro eixos (modelo experimental, separado do VSCS). */
export default async function Pagina() {
  const base = await lerBase();
  // calculadas uma vez por base na instância (as mesmas de Sinais, Contas e da página da conta)
  const linhas = linhasDaBase(base, dados as unknown as DadosAquisicao, clima as unknown as DadosClima, regrasIcp as unknown as RegrasIcp);
  // S-1: a tela recebe as linhas prontas e só o índice leve da casca, não o snapshot inteiro
  return <TelaPrioridade base={paraCasca(base)} linhas={linhas} />;
}
