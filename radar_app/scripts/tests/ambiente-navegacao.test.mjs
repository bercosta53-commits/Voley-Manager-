import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cameraDaVertical, verticalNoCentro, rotulosVisiveis} from '../../lib/ambiente-navegacao.ts';
const setores = Array.from({length:20},(_,i)=>({nome:'Vertical '+i,inicio:-Math.PI/2+i*Math.PI/10,fim:-Math.PI/2+(i+1)*Math.PI/10,meio:-Math.PI/2+(i+.5)*Math.PI/10}));
test('cada vertical centra a câmera na fatia correta sem sair da área',()=>{
  for(const s of setores){
    const v=cameraDaVertical(s);
    assert.equal(verticalNoCentro(setores,v),s.nome);
    assert.ok(v.x>=0 && v.y>=0 && v.x+900/v.zoom<=900 && v.y+900/v.zoom<=900);
  }
});
test('rótulos de zoom ficam dentro da área e não colidem',()=>{
  for(const s of setores){
    const v=cameraDaVertical(s);
    const labels=rotulosVisiveis(setores,v,700,s.nome);
    assert.ok(labels.some(l=>l.nome===s.nome));
    assert.ok(labels.length<=7);
    for(const l of labels)assert.ok(l.x>=l.w/2 && l.x+l.w/2<=700 && l.y>=18 && l.y<=682);
    for(const a of labels)for(const b of labels)if(a!==b)assert.ok(Math.abs(a.x-b.x)>(a.w+b.w)/2+8 || Math.abs(a.y-b.y)>32);
  }
  assert.deepEqual(rotulosVisiveis(setores,{zoom:1,x:0,y:0},700),[]);
});
