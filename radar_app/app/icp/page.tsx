import { lerBase, lerRegrasIcp } from '@/lib/dados';
import { aliviarBase } from '@/lib/casca-dados';
import { TelaIcp } from '@/components/icp/icp';
import dados from '@/data/aquisicao.json';
import type { DadosAquisicao } from '@/lib/aquisicao-maturidade';
import { resumoIcpCamadas } from '@/lib/prioridade-linhas';

export const metadata = { title: 'ICP' };

export default async function Pagina() {
  const [base, regras] = await Promise.all([lerBase(), lerRegrasIcp()]);
  // ICP em camadas (modelo 2), o mesmo que entra na prioridade do Radar; o navegador recebe só as contagens
  const camadas = resumoIcpCamadas(base, dados as unknown as DadosAquisicao, regras);
  // S-1: o ICP usa comitê, histórico e sinais; não usa série nem decomposição do score
  return <TelaIcp base={aliviarBase(base, { decomposicao: 'nenhuma', serie: false })} regras={regras} camadas={camadas} />;
}
