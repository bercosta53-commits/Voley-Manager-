/**
 * P0-8: guarda o resultado de uma leitura cara na memória da instância do Worker por um tempo. Acessos seguintes
 * na mesma instância reaproveitam a base já baixada e interpretada, em vez de gastar CPU a cada requisição (a base
 * real passou de 2,8 MB). Leituras simultâneas com a memória vazia compartilham a mesma busca. Falha nunca fica
 * guardada: a próxima requisição tenta de novo. Testes em scripts/tests/memoria.test.mjs.
 *
 * O valor guardado é compartilhado entre requisições: quem usa não pode alterá-lo. Com `congelar`, ele é
 * congelado em profundidade (os testes ligam isso para pegar qualquer alteração por engano).
 */
export function memoComValidade<T>(
  ler: () => Promise<T>,
  validadeMs: number,
  { agora = () => Date.now(), congelar = false }: { agora?: () => number; congelar?: boolean } = {},
): (() => Promise<T>) & { limpar: () => void } {
  let guardado: { valor: T; ate: number } | null = null;
  let emCurso: Promise<T> | null = null;
  const fn = async () => {
    if (guardado && agora() < guardado.ate) return guardado.valor;
    if (emCurso) return emCurso;
    emCurso = (async () => {
      try {
        const valor = await ler();
        if (congelar) congelarFundo(valor);
        guardado = { valor, ate: agora() + validadeMs };
        return valor;
      } finally {
        emCurso = null;
      }
    })();
    return emCurso;
  };
  return Object.assign(fn, { limpar: () => ((guardado = null), (emCurso = null)) });
}

function congelarFundo(x: unknown) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    for (const v of Object.values(x)) congelarFundo(v);
  }
}

/**
 * Guarda um cálculo derivado da base enquanto a mesma base (o mesmo objeto, vindo de memoComValidade) estiver em
 * uso: as telas que recalculavam a prioridade das 348 contas a cada requisição passam a calcular uma vez por base
 * na instância. Os demais argumentos entram na chave por identidade (os JSON importados são sempre o mesmo objeto).
 */
export function memoPorBase<K extends object, A extends unknown[], R>(calcular: (k: K, ...a: A) => R): (k: K, ...a: A) => R {
  const guardado = new WeakMap<K, { a: A; r: R }>();
  return (k, ...a) => {
    const g = guardado.get(k);
    if (g && g.a.length === a.length && g.a.every((x, i) => x === a[i])) return g.r;
    const r = calcular(k, ...a);
    guardado.set(k, { a, r });
    return r;
  };
}
