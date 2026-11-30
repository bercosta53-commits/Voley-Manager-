/** Classificação exclusivamente visual v1. Não alimenta ICP, VSCS, Clima nem especialização.
 * Mercado registrado tem prioridade; ramo é uma alternativa horizontal, não uma vertical inferida.
 */
const RAMOS: Record<string,string> = {
  SW01:'Desenvolvimento de software', SW02:'ERP & Gestão empresarial', SW03:'Software especializado',
  SW04:'SaaS B2B', SW05:'Produtos digitais', SW06:'E-commerce tech',
  SV07:'Consultoria & Integração', SV08:'Consultoria & Integração', SV09:'Consultoria & Integração',
  SV10:'Outsourcing de TI', SV11:'Serviços gerenciados de TI',
  IN12:'Cloud & Infraestrutura', IN13:'Cloud & Infraestrutura', IN14:'Cloud & Infraestrutura',
  IN15:'Cloud & Infraestrutura', IN16:'Cloud & Infraestrutura',
  DA17:'Dados & Analytics', DA18:'Dados & Analytics', DA19:'Inteligência artificial', DA20:'Automação de processos',
  SE21:'Cibersegurança', SE22:'Identidade & Acesso', SE23:'Privacidade de dados',
  EN25:'DevOps & Qualidade', EN27:'IoT', EN28:'Indústria 4.0',
};
type Revisao = { nome: string; fonte: string };
/** Refinamentos verificáveis no site institucional, somente onde não há mercado específico registrado. */
const REVISOES: Record<string,Revisao> = {
  'ambrait.com': {nome:'Desenvolvimento de software', fonte:'https://ambrait.com/'},
  'digitro.com': {nome:'Atendimento & Service Desk', fonte:'https://digitro.com/'},
  'docket.com.br': {nome:'Automação de processos', fonte:'https://docket.com.br/'},
  'doutorie.com.br': {nome:'Mobilitytech', fonte:'https://doutorie.com.br/'},
  'ecomex.com.br': {nome:'Logtech', fonte:'https://www.ecomex.com.br/sobre-nos/'},
  'esss.com': {nome:'Indústria 4.0', fonte:'https://www.esss.com/'},
  'gera.com.br': {nome:'Sales & CX', fonte:'https://gera.com.br/'},
  'jexperts.com.br': {nome:'ERP & Gestão empresarial', fonte:'https://www.jexperts.com.br/'},
  'kartado.com.br': {nome:'Gestão de serviços de campo', fonte:'https://kartado.com.br/'},
  'knewin.com': {nome:'Martech', fonte:'https://www.knewin.com/'},
  'me.com.br': {nome:'Compras & Supply Chain', fonte:'https://institucional.me.com.br/en/home/'},
  'nimbi.com.br': {nome:'Compras & Supply Chain', fonte:'https://nimbi.com.br/'},
  'osbsoftware.com.br': {nome:'Distribuição de software', fonte:'https://osbsoftware.com.br/'},
  'payfy.io': {nome:'Gestão financeira & contábil', fonte:'https://payfy.io/'},
  'revizia.com.br': {nome:'Gestão financeira & contábil', fonte:'https://revizia.com.br/conheca-o-revizia/'},
  'simova.com.br': {nome:'Gestão de serviços de campo', fonte:'https://www.simova.com.br/quemsomos'},
  'sisloc.com': {nome:'ERP & Gestão empresarial', fonte:'https://sisloc.com/'},
  'targetsoftware.com.br': {nome:'Sales & CX', fonte:'https://www.targetsoftware.com.br/'},
  'trinks.com': {nome:'Beleza & Fitness', fonte:'https://negocios.trinks.com/'},
  'agidesk.com': {nome:'Atendimento & Service Desk', fonte:'https://atendimento.agidesk.com/br/central-de-ajuda/otimizando-a-operacao'},
  'checklistfacil.com': {nome:'Automação de processos', fonte:'https://checklistfacil.com/'},
  'deskmanager.com.br': {nome:'Atendimento & Service Desk', fonte:'https://www.deskmanager.com.br/'},
  'ellevosoftware.com': {nome:'Atendimento & Service Desk', fonte:'https://ellevo.com/solucao'},
  'milvus.com.br': {nome:'Atendimento & Service Desk', fonte:'https://milvus.com.br/'},
  'solucx.com.br': {nome:'Sales & CX', fonte:'https://solucx.com.br/'},
  'sults.com.br': {nome:'ERP & Gestão empresarial', fonte:'https://www.sults.com.br/sobre'},
  'tecnofit.com.br': {nome:'Beleza & Fitness', fonte:'https://www.tecnofit.com.br/'},
  'tiflux.com': {nome:'Atendimento & Service Desk', fonte:'https://tiflux.com/'},
  'superbid.net': {nome:'Marketplaces & E-commerce', fonte:'https://www.superbid.net/leilao/online'},
  'meliuz.com.br': {nome:'Marketplaces & E-commerce', fonte:'https://www.meliuz.com.br/sobre-nos'},
  'assertiva.com.br': {nome:'Dados & Analytics', fonte:'https://assertiva.com.br/institucional/sobre-nos/'},
  'bigdatacorp.com.br': {nome:'Dados & Analytics', fonte:'https://bigdatacorp.com.br/plataforma/sobre-plataforma/'},
  'nfe.io': {nome:'Gestão financeira & contábil', fonte:'https://nfe.io/docs/rest-api/'},
  'manusis4.com': {nome:'Indústria 4.0', fonte:'https://manusis4.com/'},
  'produttivo.com.br': {nome:'Gestão de serviços de campo', fonte:'https://www.produttivo.com.br/blog/field-service-fsm/'},
  'fieldcontrol.com.br': {nome:'Gestão de serviços de campo', fonte:'https://fieldcontrol.com.br/o-que-e-a-field.html'},
  'umov.me': {nome:'Gestão de serviços de campo', fonte:'https://www.umov.me/institucional/'},
  'audaces.com': {nome:'Indústria 4.0', fonte:'https://audaces.com/pt-br/quem-somos'},
  'auvo.com': {nome:'Gestão de serviços de campo', fonte:'https://www.auvo.com/sobre'},
  'gtplan.net': {nome:'Compras & Supply Chain', fonte:'https://gtplan.net/'},
  'leverpro.com.br': {nome:'Gestão financeira & contábil', fonte:'https://www.leverpro.com.br/'},
  'accountfy.com': {nome:'Gestão financeira & contábil', fonte:'https://accountfy.com/'},
  'nibo.com.br': {nome:'Gestão financeira & contábil', fonte:'https://www.nibo.com.br/'},
  'sci.com.br': {nome:'Gestão financeira & contábil', fonte:'https://www.sci.com.br/'},
};
export type ClusterEstrategico = {nome:string; origem:'mercado'|'ramo'|'revisao'|'pendente'; fonte?:string; revisar:boolean};
type Entrada = { dominio?:string|null; especializacao?:{codigo?:string|null;nome?:string|null}|null; ramoTI?:{codigo?:string|null;nome?:string|null}|null };
export function clusterEstrategico(c: Entrada): ClusterEstrategico {
  const esp = c.especializacao?.codigo ?? '';
  const mercado = c.especializacao?.nome?.trim();
  if (esp.startsWith('ESP') && mercado) return {nome:mercado,origem:'mercado',revisar:false};
  const dominio = (c.dominio ?? '').toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').split('/')[0];
  const rev = REVISOES[dominio];
  if (rev) return {...rev,origem:'revisao',revisar:false};
  const ramo = c.ramoTI?.codigo ?? '';
  const nome = RAMOS[ramo];
  if (nome) return {nome,origem:'ramo',revisar:['SW03','SW04','SW05'].includes(ramo)};
  return {nome:'A investigar',origem:'pendente',revisar:true};
}
