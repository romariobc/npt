// Local prototype only. Roles are simulated, not authenticated.
export const ROLE_NAMES = { pharmacist: 'Farmacêutico', technician: 'Técnico', assistant: 'Auxiliar', nursing: 'Enfermagem' };
const EPOCH = '2026-12-15';
const ACTIVE_STAGES = ['review', 'receiving', 'dispensing'];
export const periodOf = value => String(value || '').slice(0, 7);
export function dayOf(value = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function cycleClosedToday(state, at = new Date()) {
  return state.cycleClosedOn === dayOf(at);
}
export function createExample() {
  const sample = (n, patient, unit, stage, extra = {}) => ({
    id: `NPT-DEMO-${String(n).padStart(3, '0')}`, patient: `${patient} · fictício`, chart: `DEMO-${n}`,
    unit, bed: String(n - 20).padStart(2, '0'), flow: '50 mL/h', volume: '1200 mL',
    stage, createdAt: `${EPOCH}T08:00:00-03:00`, receivedAt: null, lot: '',
    occurrences: [], events: [{ title: 'Prescrição recebida por e-mail', at: `${EPOCH}T08:00:00-03:00`, actor: 'Marina · farmacêutica fictícia' }], ...extra
  });
  const received = n => ({ lot: `DEMO-B${n}`, receivedAt: `${EPOCH}T15:10:00-03:00`, condition: 'accepted' });
  const state = { version: 1, sequence: 32, records: [
    sample(24, 'Ana', 'Clínica médica', 'review'),
    sample(25, 'Bruno', 'Cirurgia', 'review'),
    sample(26, 'Clara', 'UTI', 'receiving', { sentAt: `${EPOCH}T10:00:00-03:00` }),
    sample(27, 'Davi', 'Clínica médica', 'receiving', { ...received(27), condition: 'rejected', occurrences: [{ id: 'occ-27', origin: 'supplier', reason: 'Identificação divergente da prescrição', destination: 'pending', confirmedAt: null, reference: '' }] }),
    sample(28, 'Eva', 'UTI', 'dispensing', received(28)),
    sample(29, 'Fábio', 'Cirurgia', 'dispensing', received(29)),
    sample(30, 'Gabriela', 'Clínica médica', 'done', { ...received(30), dispensedAt: `${EPOCH}T21:03:00-03:00`, delivery: 'Profissional fictício', receiver: 'Responsável fictício' }),
    sample(31, 'Henrique', 'UTI', 'closed', { lot: 'DEMO-B31', receivedAt: '2026-11-30T15:00:00-03:00', condition: 'rejected', occurrences: [{ id: 'occ-31', origin: 'supplier', reason: 'Embalagem danificada', destination: 'unusable', confirmedAt: `${EPOCH}T10:00:00-03:00`, reference: 'E-mail fictício REF-DEMO-31', confirmedBy: 'Marina · farmacêutica fictícia' }] })
  ] };
  for (const r of state.records) {
    if (r.sentAt) r.events.push({ title: 'Avaliação e encaminhamento confirmados', at: r.sentAt, actor: 'Farmacêutico fictício' });
    if (r.receivedAt) r.events.push({ title: r.condition === 'rejected' ? 'Chegada registrada · vistoria reprovada' : 'Chegada conforme e armazenamento registrados', at: r.receivedAt, actor: 'Técnico fictício' });
    if (r.dispensedAt) r.events.push({ title: 'Dispensação confirmada', at: r.dispensedAt, actor: 'Técnico fictício' });
    for (const o of r.occurrences) if (o.confirmedAt) r.events.push({ title: `Confirmação do fornecedor · competência ${periodOf(r.receivedAt)}`, at: o.confirmedAt, actor: o.confirmedBy });
    // The previous-month example must not start with a prescription created later.
    if (periodOf(r.receivedAt) === '2026-11') { r.createdAt = '2026-11-30T08:00:00-03:00'; r.events[0].at = r.createdAt; }
  }
  return state;
}
export function deduction(record) {
  return Boolean(record.receivedAt && record.occurrences.some(o => o.origin === 'supplier' && ['returned', 'unusable'].includes(o.destination) && o.confirmedAt));
}
export function pendingSupplier(record) {
  return record.occurrences.some(o => o.origin === 'supplier' && !o.confirmedAt);
}
export function monthly(records, period) {
  const rows = records.filter(r => periodOf(r.receivedAt) === period);
  return { rows, arrivals: rows.length, deductions: rows.filter(deduction).length,
    pending: rows.filter(pendingSupplier).length, accounted: rows.length - rows.filter(deduction).length };
}
function requireText(value, label) { if (!String(value || '').trim()) throw new Error(`Preencha ${label}.`); }
export function transition(state, id, action, data, role, at = new Date().toISOString(), userEmail = '') {
  if (!ROLE_NAMES[role]) throw new Error('Selecione um perfil de demonstração.');
  const next = structuredClone(state);
  const r = next.records.find(r => r.id === id);
  if (!r) throw new Error('Registro não encontrado.');
  const wasActive = ACTIVE_STAGES.includes(r.stage);
  const actor = userEmail ? `${String(userEmail).trim().toLowerCase()} · ${ROLE_NAMES[role]}` : `${ROLE_NAMES[role]} fictício`;
  let title;
  if (role === 'nursing' && action !== 'nursing-occurrence') throw new Error('Enfermagem pode apenas sinalizar devolução ou perda.');
  if (role !== 'nursing' && action === 'nursing-occurrence') throw new Error('A sinalização rápida é exclusiva do perfil simulado de Enfermagem.');
  if (action === 'send') {
    if (role !== 'pharmacist') throw new Error('O farmacêutico confirma a avaliação e o encaminhamento.');
    if (r.stage !== 'review') throw new Error('Esta prescrição já foi encaminhada.');
    if (!data.checked) throw new Error('Confirme a avaliação da prescrição e o encaminhamento à empresa.');
    r.stage = 'receiving'; r.sentAt = at; title = 'Avaliação e encaminhamento confirmados';
  } else if (action === 'receive') {
    if (r.stage !== 'receiving' || r.receivedAt) throw new Error('A chegada desta bolsa já foi registrada ou não está disponível.');
    requireText(data.lot, 'o lote exclusivo');
    if (next.records.some(x => x.id !== id && x.lot.trim().toLowerCase() === data.lot.trim().toLowerCase())) throw new Error('Este lote já possui uma chegada registrada.');
    if (!['accepted', 'rejected'].includes(data.condition)) throw new Error('Informe o resultado da vistoria.');
    if (data.condition === 'accepted' && (!data.checked || !data.stored)) throw new Error('Confirme a conferência e o armazenamento.');
    if (data.condition === 'rejected') requireText(data.reason, 'o motivo da reprovação');
    const previousUnit = r.unit, previousBed = r.bed;
    const updatedUnit = String(data.unit || r.unit).trim(), updatedBed = String(data.bed || r.bed).trim();
    if (!updatedUnit || !updatedBed) throw new Error('Informe a unidade e o leito da prescrição que acompanha a bolsa.');
    const locationChanged = updatedUnit !== previousUnit || updatedBed !== previousBed;
    r.unit = updatedUnit; r.bed = updatedBed;
    r.lot = data.lot.trim(); r.receivedAt = at; r.condition = data.condition;
    if (data.condition === 'accepted') r.stage = 'dispensing';
    else r.occurrences.push({ id: `occ-${r.id}-${r.events.length}`, origin: 'supplier', reason: data.reason.trim(), destination: 'pending', confirmedAt: null, reference: '' });
    title = data.condition === 'accepted' ? 'Chegada conforme e armazenamento registrados' : 'Chegada registrada · bolsa reprovada na vistoria';
    if (locationChanged) r.events.push({ title: `Unidade/leito atualizados na chegada · ${previousUnit}, leito ${previousBed} → ${updatedUnit}, leito ${updatedBed}`, at, actor });
  } else if (action === 'dispense') {
    if (r.stage !== 'dispensing' || r.condition !== 'accepted' || r.dispensedAt) throw new Error('A bolsa não está disponível para dispensação.');
    requireText(data.delivery, 'quem entregou'); requireText(data.receiver, 'quem recebeu');
    if (!data.checked) throw new Error('Confirme a reconferência do lote e da identificação.');
    r.delivery = data.delivery.trim(); r.receiver = data.receiver.trim(); r.dispensedAt = at; r.stage = 'done'; title = 'Dispensação confirmada';
  } else if (action === 'occurrence') {
    requireText(data.reason, 'o motivo da ocorrência');
    if (!['supplier', 'hospital', 'pharmacy'].includes(data.origin) || !['pending', 'document', 'returned', 'unusable'].includes(data.destination)) throw new Error('Revise a origem e o destino da ocorrência.');
    if (!r.receivedAt && ['returned', 'unusable'].includes(data.destination)) throw new Error('Sem chegada registrada, documente a pendência da prescrição.');
    let o = r.occurrences.find(o => o.id === data.occurrenceId);
    if (o?.confirmedAt) throw new Error('Uma confirmação já registrada precisa de um fluxo de correção, fora desta prévia.');
    if (!o) { o = { id: `occ-${r.id}-${r.events.length}`, confirmedAt: null, reference: '' }; r.occurrences.push(o); }
    Object.assign(o, { origin: data.origin, reason: data.reason.trim(), destination: data.destination });
    if (['returned', 'unusable'].includes(data.destination)) r.stage = 'closed';
    title = `Ocorrência registrada · ${data.reason.trim()}`;
  } else if (action === 'nursing-occurrence') {
    if (role !== 'nursing') throw new Error('Esta sinalização rápida é destinada ao perfil simulado de Enfermagem.');
    if (!r.receivedAt || !['returned', 'unusable'].includes(data.destination)) throw new Error('Selecione uma bolsa recebida e informe devolução ou perda.');
    requireText(data.reason, 'o motivo da devolução ou perda');
    const reason = data.reason.trim();
    r.occurrences.push({ id: `occ-${r.id}-${r.events.length}`, origin: 'hospital', reason, destination: data.destination, confirmedAt: null, reference: '' });
    r.stage = 'closed';
    title = `Enfermagem sinalizou ${data.destination === 'returned' ? 'devolução' : 'perda/inutilização'} · ${reason}`;
  } else if (action === 'confirm') {
    if (role !== 'pharmacist') throw new Error('Somente o farmacêutico pode registrar a confirmação do fornecedor.');
    const o = r.occurrences.find(o => o.id === data.occurrenceId);
    if (!r.receivedAt || !o || o.origin !== 'supplier' || !['returned', 'unusable'].includes(o.destination) || o.confirmedAt) throw new Error('Registre a devolução ou inutilização por defeito da empresa antes de confirmar a dedução.');
    requireText(data.reference, 'a referência da confirmação');
    o.confirmedAt = at; o.confirmedBy = actor; o.reference = data.reference.trim();
    title = `Confirmação do fornecedor registrada · competência ${periodOf(r.receivedAt)}`;
  } else throw new Error('Ação desconhecida.');
  r.events.push({ title, at, actor });
  if (wasActive && ['done', 'closed'].includes(r.stage) && !next.records.some(record => ACTIVE_STAGES.includes(record.stage))) {
    next.cycleDate = dayOf(at);
    next.cycleClosedOn = dayOf(at);
    next.cycleClosedAt = at;
  }
  return next;
}
