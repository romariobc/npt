import test from 'node:test';
import assert from 'node:assert/strict';
import { createExample, transition, monthly, deduction } from './model.mjs';

const at = '2026-12-15T19:30:00-03:00';
test('only pharmacist can confirm review and forwarding',()=>{
  const state=createExample();
  assert.throws(()=>transition(state,'NPT-DEMO-024','send',{checked:true},'technician',at),/farmacêutico/);
  assert.equal(state.records[0].stage,'review');
  assert.equal(transition(state,'NPT-DEMO-024','send',{checked:true},'pharmacist',at).records[0].stage,'receiving');
});
test('rejected arrival counts but cannot be dispensed',()=>{
  const state=transition(createExample(),'NPT-DEMO-026','receive',{lot:'DEMO-REJECTED',condition:'rejected',reason:'Vazamento'},'assistant',at);
  assert.equal(monthly(state.records,'2026-12').arrivals,5);
  assert.equal(state.records.find(r=>r.id==='NPT-DEMO-026').stage,'receiving');
  assert.throws(()=>transition(state,'NPT-DEMO-026','dispense',{checked:true,delivery:'A',receiver:'B'},'pharmacist',at),/não está disponível/);
  assert.equal(monthly(state.records,'2026-12').deductions,0);
});
test('lot is exclusive, including rejected arrivals',()=>{
  const state=createExample();
  assert.throws(()=>transition(state,'NPT-DEMO-026','receive',{lot:'demo-b27',condition:'accepted',checked:true,stored:true},'technician',at),/lote já/);
  assert.throws(()=>transition(state,'NPT-DEMO-027','receive',{lot:'NEW',condition:'accepted',checked:true,stored:true},'technician',at),/já foi registrada/);
});
test('accepted receipt requires conference and storage',()=>{
  const state=createExample();
  assert.throws(()=>transition(state,'NPT-DEMO-026','receive',{lot:'DEMO-NEW',condition:'accepted',checked:true},'technician',at),/armazenamento/);
  const next=transition(state,'NPT-DEMO-026','receive',{lot:'DEMO-NEW',condition:'accepted',checked:true,stored:true},'technician',at);
  assert.equal(next.records.find(r=>r.id==='NPT-DEMO-026').stage,'dispensing');
});
test('dispensing is recorded once and does not remove arrival',()=>{
  const state=transition(createExample(),'NPT-DEMO-028','dispense',{checked:true,delivery:'Pessoa A',receiver:'Pessoa B'},'assistant',at);
  assert.equal(state.records.find(r=>r.id==='NPT-DEMO-028').stage,'done');
  assert.equal(monthly(state.records,'2026-12').arrivals,4);
  assert.throws(()=>transition(state,'NPT-DEMO-028','dispense',{checked:true,delivery:'A',receiver:'B'},'assistant',at),/não está disponível/);
});
test('hospital loss does not imply supplier deduction',()=>{
  const state=transition(createExample(),'NPT-DEMO-028','occurrence',{reason:'Perda de acesso',origin:'hospital',destination:'unusable'},'assistant',at);
  assert.equal(monthly(state.records,'2026-12').arrivals,4);
  assert.equal(monthly(state.records,'2026-12').deductions,0);
});
test('pharmacist confirmation required after supplier disposition, credited to arrival month',()=>{
  let state=createExample();
  assert.throws(()=>transition(state,'NPT-DEMO-027','confirm',{occurrenceId:'occ-27',reference:'email'},'pharmacist',at),/antes de confirmar/);
  state=transition(state,'NPT-DEMO-027','occurrence',{occurrenceId:'occ-27',origin:'supplier',reason:'Identificação incorreta',destination:'unusable'},'technician',at);
  assert.equal(deduction(state.records.find(r=>r.id==='NPT-DEMO-027')),false);
  assert.throws(()=>transition(state,'NPT-DEMO-027','confirm',{occurrenceId:'occ-27',reference:'REF-DEMO'},'assistant',at),/Somente o farmacêutico/);
  assert.throws(()=>transition(state,'NPT-DEMO-027','confirm',{occurrenceId:'occ-27',reference:''},'pharmacist',at),/referência/);
  state=transition(state,'NPT-DEMO-027','confirm',{occurrenceId:'occ-27',reference:'REF-DEMO'},'pharmacist','2027-01-03T10:00:00-03:00');
  assert.equal(monthly(state.records,'2026-12').deductions,1);
  assert.equal(monthly(state.records,'2027-01').deductions,0);
  assert.throws(()=>transition(state,'NPT-DEMO-027','confirm',{occurrenceId:'occ-27',reference:'REF-DEMO'},'pharmacist',at),/antes de confirmar/);
  assert.equal(monthly(state.records,'2026-12').arrivals,4);
});
test('documented prescription problem creates neither arrival nor deduction',()=>{
  const state=transition(createExample(),'NPT-DEMO-024','occurrence',{origin:'pharmacy',destination:'document',reason:'Encaminhamento atrasado'},'pharmacist',at);
  assert.equal(monthly(state.records,'2026-12').arrivals,4);
  assert.equal(state.records[0].receivedAt,null);
  assert.equal(deduction(state.records[0]),false);
});
