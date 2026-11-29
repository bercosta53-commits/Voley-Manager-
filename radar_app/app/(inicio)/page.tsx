import { aliviarBase } from '@/lib/casca-dados';
import { lerBase } from '@/lib/dados';
import { Hoje } from '@/components/hoje/hoje';
import dados from '@/data/aquisicao.json';
import clima from '@/data/clima.json';
import regrasIcp from '@/data/icp.json';
import type { DadosClima } from '@/lib/clima';
import type { DadosAquisicao } from '@/lib/aquisicao-maturidade';
import type { RegrasIcp } from '@/lib/icp';
import { prioridadePorConta } from '@/lib/prioridade-linhas';

// a página do mesmo nível do layout não recebe o modelo de título: o título vai completo
export const metadata = { title: { absolute: 'Sinais | Velora Radar' } };

// Os estados da tela (?estado=carregando|vazio|erro|sem-permissao) são lidos no navegador, para a página também
// funcionar como arquivo estático (publicação).
export default async function Pagina() {
  const base = await lerBase();
  // prioridade integrada de cada conta (a mesma do Radar): os contadores Hotspot e Sweet spot levam a Contas filtrada
  const prioridade = prioridadePorConta(base, dados as unknown as DadosAquisicao, clima as unknown as DadosClima, regrasIcp as unknown as RegrasIcp);
  // S-1: decomposição do score só nas contas com sinal (os cartões); histórico não é usado em Hoje
  return <Hoje base={aliviarBase(base, { decomposicao: 'com_sinal', historico: 'nenhum' })} prioridade={prioridade} />;
}
