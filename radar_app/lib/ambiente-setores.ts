import type { PontoAmbiente } from './ambiente';
import { hash01 } from './proximidade';

/** Fatias em ordem alfabética, com espaço mínimo para identificar verticais pequenas.
 * O ângulo vira categoria; o raio e a faixa continuam sendo os do motor original. */
export function setoresDoAlvo(pontos: PontoAmbiente[]) {
  const grupos = new Map<string, PontoAmbiente[]>();
  for (const p of pontos) {
    const nome = p.linha.verticalMercado?.trim() || 'Sem vertical';
    const grupo = grupos.get(nome) ?? [];
    grupo.push(p);
    grupos.set(nome, grupo);
  }
  const ordenados = [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  const minimo = Math.min(Math.PI / 24, Math.PI / Math.max(1, ordenados.length));
  const restante = 2 * Math.PI - minimo * ordenados.length;
  let inicio = -Math.PI / 2;
  const angulos = new Map<string, number>();
  const setores = ordenados.map(([nome, ps], i) => {
    const largura = minimo + restante * ps.length / Math.max(1, pontos.length);
    const fim = inicio + largura;
    // Distribuição angular determinística por ID. Não modifica a distância ao centro.
    const margem = Math.min(largura * 0.16, 0.035);
    for (const p of ps) angulos.set(p.linha.contaId, inicio + margem + (largura - 2 * margem) * hash01(p.linha.contaId));
    const setor = { nome, n: ps.length, inicio, fim, meio: (inicio + fim) / 2, numero: i + 1 };
    inicio = fim;
    return setor;
  });
  return { setores, angulos };
}

