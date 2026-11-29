import { aliviarBase } from '@/lib/casca-dados';
import { lerBase } from '@/lib/dados';
import { Hoje } from '@/components/hoje/hoje';
import dados from '@/data/aquisicao.json';
import clima from '@/data/clima.json';
import regrasIcp from '@/data/icp.json';
import type { DadosClima } from '@/lib/clima';
import type { DadosAquisicao } from '@/lib/aquisicao-maturidade';
import type { RegrasIcp } from '@/lib/icp';
import type { PrioridadeConta } from '@/lib/caixa';
import { auditoriasPorDominio, climaPorCodigo, fonteAquisicao, linhasPrioridade, opcoesPrioridade } from '@/lib/prioridade-linhas';
import { expandirLinhas } from '@/lib/prioridade-transporte';

// a página do mesmo nível do layout não recebe o modelo de título: o título vai completo
export const metadata = { title: { absolute: 'Sinais | Velora Radar' } };

// Os estados da tela (?estado=carregando|vazio|erro|sem-permissao) são lidos no navegador, para a página também
// funcionar como arquivo estático (publicação).
export default async function Pagina() {
  const base = await lerBase();
  // prioridade integrada de cada conta (a mesma do Radar), só hotspot e sweet spot: vira filtro na caixa de sinais
  const auditorias = auditoriasPorDominio(fonteAquisicao(base, dados as unknown as DadosAquisicao));
  const linhas = expandirLinhas(
    linhasPrioridade(base, auditorias, new Date(), climaPorCodigo(clima as unknown as DadosClima), opcoesPrioridade(base, clima as unknown as DadosClima, regrasIcp as unknown as RegrasIcp, auditorias)),
  );
  const prioridade: Record<string, PrioridadeConta> = {};
  for (const l of linhas) if (l.visao.situacaoSweetSpot === 'sweet_spot') prioridade[l.contaId] = l.visao.hotspot ? 'hotspot' : 'sweet_spot';
  // S-1: decomposição do score só nas contas com sinal (os cartões); histórico não é usado em Hoje
  return <Hoje base={aliviarBase(base, { decomposicao: 'com_sinal', historico: 'nenhum' })} prioridade={prioridade} />;
}
