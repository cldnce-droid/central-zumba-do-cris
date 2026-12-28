import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcile} from '../lib/finance/access.ts';
const header=['ID','Nome','WhatsApp','Acesso PWA'];
const finance=['P123','José','48999998888','inativo'];
const student={id:'u1',nome:'Jose Teste',whatsapp:'+55 48 9999-8888',statusCadastro:'ativo',statusPagamento:'pago'};
const result=(a=student,b=finance)=>reconcile([a],[header,b]);
test('não renovou, depois pagou; preserva o pagamento e é idempotente',()=>{
  const off=result().rows[0];
  assert.equal(off.statusCadastro,'inativo');
  assert.equal(off.statusPagamento,'pago');
  assert.equal(result(off).changes.length,0);
  assert.equal(result(off,[...finance.slice(0,3),'ativo']).rows[0].statusCadastro,'ativo');
  assert.equal(student.statusCadastro,'ativo');
});
test('não libera pendentes, dados incertos ou sem decisão',()=>{
  for(const statusCadastro of ['pendente','','bloqueado'])
    assert.equal(result({...student,statusCadastro}).changes.length,0);
  for (const status of ['','A receber','Sem retorno','#REF!'])
    assert.equal(result(student,[...finance.slice(0,3),status]).changes.length,0);
  for(const change of [{whatsapp:''},{nome:'Carla'},{id:''},{whatsapp:'48999998889'}])
    assert.equal(result({...student,...change}).changes.length,0);
});
test('duplicação em qualquer base bloqueia alteração',()=>{
  assert.equal(reconcile([student,{...student,id:'u2'}],[header,finance]).changes.length,0);
  assert.equal(reconcile([student],[header,finance,['P9','Outra','48999998888','ativo']]).changes.length,0);
  assert.throws(()=>reconcile([student],[['ID']]));
});
