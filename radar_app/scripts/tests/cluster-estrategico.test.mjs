import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clusterEstrategico} from '../../lib/cluster-estrategico.ts';
test('mercado registrado preserva Teknisa como Foodtech',()=>{
 const c={dominio:'teknisa.com',especializacao:{codigo:'ESP20',nome:'Foodtech'},ramoTI:{codigo:'SW02'}};
 const original=JSON.stringify(c);
 assert.equal(clusterEstrategico(c).nome,'Foodtech');
 assert.equal(JSON.stringify(c),original);
});
test('segurança e identidade saem de sem vertical/generalista',()=>{
 assert.equal(clusterEstrategico({ramoTI:{codigo:'SE21'}}).nome,'Cibersegurança');
 assert.equal(clusterEstrategico({especializacao:{codigo:'GEN'},ramoTI:{codigo:'SE22'}}).nome,'Identidade & Acesso');
});
test('revisões têm fonte; software genérico permanece marcado para revisão',()=>{
 const a=clusterEstrategico({dominio:'https://www.auvo.com/',ramoTI:{codigo:'SW03'}});
 assert.equal(a.origem,'revisao');assert.ok(a.fonte);
 assert.equal(clusterEstrategico({ramoTI:{codigo:'SW03'}}).revisar,true);
 assert.equal(clusterEstrategico({}).origem,'pendente');
});
