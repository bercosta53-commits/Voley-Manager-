import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setoresDoAlvo } from '../../lib/ambiente-setores.ts';

const ponto = (id, verticalMercado, raio) => ({ linha: { contaId: id, verticalMercado }, raio });
test('fatias em ordem alfabética, cobertura integral e ângulos dentro da própria fatia', () => {
  const pontos = [ponto('1','Fintech',0.1), ponto('2','Agtech',0.4), ponto('3','Fintech',0.6), ponto('4',null,0.8)];
  const antes = JSON.stringify(pontos);
  const a = setoresDoAlvo(pontos);
  assert.deepEqual(a.setores.map(s=>s.nome), ['Agtech','Fintech','Sem vertical']);
  assert.equal(a.setores.reduce((n,s)=>n+s.n,0), pontos.length);
  assert.ok(Math.abs(a.setores.at(-1).fim - a.setores[0].inicio - Math.PI*2)<1e-9);
  for (const p of pontos) {
    const s = a.setores.find(s=>s.nome===(p.linha.verticalMercado || 'Sem vertical'));
    assert.ok(a.angulos.get(p.linha.contaId)>s.inicio && a.angulos.get(p.linha.contaId)<s.fim);
  }
  for (const s of a.setores) assert.ok(Math.abs(s.fim - s.inicio - 2 * Math.PI / a.setores.length) < 1e-9);
  assert.deepEqual(a.angulos,setoresDoAlvo([...pontos].reverse()).angulos);
  assert.equal(JSON.stringify(pontos),antes);
});
test('base vazia não cria fatias nem pontos', () => {
  assert.equal(setoresDoAlvo([]).setores.length,0);
  assert.equal(setoresDoAlvo([]).angulos.size,0);
});
