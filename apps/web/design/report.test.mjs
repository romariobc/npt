import test from 'node:test';
import assert from 'node:assert/strict';
import { createExample, transition } from './model.mjs';
import { monthlyCsv } from './report.mjs';

test('monthly export preserves arrival month, summaries and all three deduction states without patient data', () => {
  let state = transition(createExample(), 'NPT-DEMO-028', 'occurrence', {
    origin: 'hospital', destination: 'unusable', reason: 'PRIVATE-REASON'
  }, 'technician');
  for (const r of state.records) Object.assign(r, {
    patient: 'PRIVATE-PATIENT', chart: 'PRIVATE-CHART', bed: 'PRIVATE-BED',
    volume: 'PRIVATE-VOLUME', flow: 'PRIVATE-FLOW'
  });
  const names = { closed: 'Encerrada por ocorrência', receiving: 'Recebimento', dispensing: 'Dispensação', done: 'Dispensada' };
  const november = monthlyCsv(state.records, '2026-11', names);
  const december = monthlyCsv(state.records, '2026-12', names);
  for (const csv of [november, december]) {
    assert.ok(csv.startsWith('\uFEFF'));
    assert.doesNotMatch(csv, /PRIVATE-|NPT-DEMO-|Paciente|Prontuário|Leito/);
  }
  assert.match(november, /"Total de bolsas recebidas";"";"";"";"";"1"/);
  assert.match(november, /"Deduções confirmadas";"";"";"";"";"1"/);
  assert.match(november, /"Quantidade final após deduções confirmadas";"";"";"";"";"0"/);
  assert.match(november, /"DEMO-B31";[^\r\n]+;"Confirmada";"1"/);
  assert.doesNotMatch(december, /DEMO-B31/);
  assert.match(december, /"Total de bolsas recebidas";"";"";"";"";"4"/);
  assert.match(december, /"Deduções confirmadas";"";"";"";"";"0"/);
  assert.match(december, /"Quantidade final após deduções confirmadas";"";"";"";"";"4"/);
  assert.match(december, /"DEMO-B27";[^\r\n]+;"Pendente";"1"/);
  assert.match(december, /"DEMO-B28";[^\r\n]+;"Sem dedução";"1"/);
});

test('export escapes lot quotes, separators and spreadsheet formulas', () => {
  const state = createExample();
  state.records.find(r => r.id === 'NPT-DEMO-031').lot = '=TEST;"LOT"';
  assert.ok(monthlyCsv(state.records, '2026-11', {closed:'Encerrada'}).includes('"\'=TEST;""LOT"""'));
});
