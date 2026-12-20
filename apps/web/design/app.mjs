import { createExample, transition, monthly, deduction, pendingSupplier, ROLE_NAMES, periodOf, dayOf, cycleClosedToday } from './model.mjs';
import { monthlyCsv } from './report.mjs';

const KEY = 'npt_design_preview_v1';
const SESSION_KEY = 'npt_demo_session_v1';
const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const shapes = {
  board:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18M6 7h0M12 7h0M18 7h0"/>',
  flag:'<path d="M5 21V4m0 0c6-5 8 5 14 0v10c-6 5-8-5-14 0"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  report:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  leaf:'<path d="M19 4C10 2 3 6 5 13c2 7 13 6 14-9ZM5 20c1-6 6-10 10-12"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  check:'<path d="m5 12 4 4L19 6"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>', open:'<path d="M14 4h6v6m0-6-9 9M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  drop:'<path d="M12 3S5 11 5 15a7 7 0 0 0 14 0c0-4-7-12-7-12Z"/>',
  volume:'<path d="M7 3h10v18H7zM7 8h4M7 13h4M7 18h4"/>',
  alert:'<path d="m12 3 10 18H2L12 3Zm0 5v6m0 3h0"/>',
  snow:'<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3"/>',
  bag:'<rect x="6" y="5" width="12" height="14" rx="3"/><path d="M10 5V3h4v2M12 10v5m-2-2h4M10 19v3m4-3v3"/>'
};
const icon = name => `<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">${shapes[name] || shapes.bag}</svg></span>`;
const decorate = () => document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon).replace(/^<span[^>]*>|<\/span>$/g, ''); el.setAttribute('aria-hidden','true'); });
function loadSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (typeof saved?.email === 'string' && saved.email.trim() && ROLE_NAMES[saved.role]) {
      return { email: saved.email.trim().toLowerCase(), role: saved.role };
    }
  } catch { /* Show the login form when browser storage is unavailable. */ }
  return null;
}
let state = createExample();
try {
  const stored = JSON.parse(localStorage.getItem(KEY));
  if (stored?.version === 1 && Array.isArray(stored.records) && Number.isInteger(stored.sequence) && stored.records.every(r => typeof r.id === 'string' && Array.isArray(r.events) && Array.isArray(r.occurrences))) state = stored;
} catch { /* Keep a usable preview without importing old application records. */ }
let view = 'board';
let session = loadSession();
let role = session?.role || 'pharmacist';
let period = '2026-12';
let toastTimer;
const actorLabel = () => `${session.email} · ${ROLE_NAMES[session.role]}`;
const headings = {
  board:['VISÃO OPERACIONAL','Fluxo de bolsas','Uma visão de cada etapa. Uma próxima ação para cada bolsa.','Operação'],
  occurrences:['ACOMPANHAMENTO','Ocorrências','Da sinalização à resolução, com o lote sempre à vista.','Ocorrências'],
  history:['RASTREABILIDADE','Histórico de movimentações','O percurso de cada prescrição, do e-mail à entrega.','Histórico'],
  report:['CONFERÊNCIA ADMINISTRATIVA','Conferência mensal','Quantidades, lotes e deduções por mês de chegada.','Conferência mensal']
};
const stageNames = { review:'Avaliação da prescrição', receiving:'Recebimento da bolsa', dispensing:'Dispensação', done:'Dispensada', closed:'Encerrada por ocorrência' };
const destinations = { pending:'Pendente de resolução', document:'Problema documentado', returned:'Devolução', unusable:'Inutilização' };
const origins = { supplier:'Empresa fornecedora', hospital:'Hospital / enfermaria', pharmacy:'Fluxo da farmácia' };
function date(value, withTime = true) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'short', ...(withTime ? { hour:'2-digit', minute:'2-digit' } : {}), timeZone:'America/Fortaleza' }).format(new Date(value));
}
function patientInitials(name) {
  const words = String(name || '').replace(/·\s*fictício\b/ig, '').match(/[\p{L}\p{M}]+/gu) || [];
  return words.map(part => `${Array.from(part)[0].toLocaleUpperCase('pt-BR')}.`).join(' ') || 'Não informado';
}
function traceEventTitle(title) {
  const value = String(title || 'Movimentação registrada');
  if (/ocorrência registrada/i.test(value)) return 'Ocorrência registrada';
  if (/enfermagem sinalizou devolução/i.test(value)) return 'Enfermagem sinalizou devolução';
  if (/enfermagem sinalizou perda/i.test(value)) return 'Enfermagem sinalizou perda ou inutilização';
  if (/unidade\/leito atualizados/i.test(value)) return 'Unidade ou leito atualizados na chegada';
  if (/confirmação do fornecedor/i.test(value)) return 'Confirmação do fornecedor registrada';
  return value;
}
function traceActor(actor) {
  const value = String(actor || '').trim();
  if (!value) return 'Não informado';
  const parts = value.split(' · ');
  return parts.length > 1 ? parts.slice(1).join(' · ') : value;
}
function exportTraceabilityPdf(records, selectedPeriod) {
  const rows = monthly(records, selectedPeriod).rows;
  const popup = window.open('', '_blank');
  if (!popup) { message('Permita a abertura de pop-ups para gerar o PDF.', true); return; }
  const generated = new Intl.DateTimeFormat('pt-BR', { dateStyle:'short', timeStyle:'short', timeZone:'America/Fortaleza' }).format(new Date());
  const content = rows.map(record => {
    const events = [...record.events].sort((a,b) => new Date(a.at) - new Date(b.at));
    return `<article class="bag"><h2>Bolsa ${esc(record.lot || 'Sem código')}</h2><dl class="facts"><div><dt>Paciente · iniciais</dt><dd>${esc(patientInitials(record.patient))}</dd></div><div><dt>Número do prontuário</dt><dd>${esc(record.chart || 'Não informado')}</dd></div><div><dt>Código da bolsa / lote</dt><dd>${esc(record.lot || 'Não informado')}</dd></div><div><dt>Quem entregou</dt><dd>${esc(record.delivery || 'Não registrado')}</dd></div><div><dt>Quem recebeu</dt><dd>${esc(record.receiver || 'Não registrado')}</dd></div><div><dt>Situação atual</dt><dd>${esc(stageNames[record.stage] || record.stage)}</dd></div></dl><h3>Percurso · horários de Fortaleza</h3><ol>${events.map(item => `<li><time>${esc(date(item.at))}</time><strong>${esc(traceEventTitle(item.title))}</strong><span>${esc(traceActor(item.actor))}</span></li>`).join('') || '<li>Sem eventos registrados.</li>'}</ol></article>`;
  }).join('') || '<p class="empty">Nenhuma bolsa com chegada registrada nesta competência.</p>';
  popup.document.open();
  popup.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Rastreabilidade NPT · ${esc(selectedPeriod)}</title><style>
    *{box-sizing:border-box}body{font:14px/1.45 Arial,sans-serif;color:#172b3a;margin:32px auto;max-width:920px;padding:0 24px}header{border-bottom:3px solid #176b68;padding-bottom:14px;margin-bottom:22px}h1{font-size:24px;margin:0 0 6px}header p{margin:4px 0;color:#536575}.notice{background:#f1f6f5;border-left:4px solid #176b68;padding:12px;margin:18px 0}.bag{border:1px solid #cbd5dc;border-radius:8px;padding:18px;margin:18px 0;break-inside:avoid}h2{font-size:18px;margin:0 0 12px;color:#145c59}.facts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 18px}.facts div{border-bottom:1px solid #e3e9ed;padding:4px 0 8px}.facts dt{font-size:11px;text-transform:uppercase;color:#637583}.facts dd{margin:3px 0;font-weight:600;overflow-wrap:anywhere}h3{font-size:14px;margin:16px 0 8px}ol{margin:0;padding:0;list-style:none}li{display:grid;grid-template-columns:125px 1fr 170px;gap:10px;padding:8px 0;border-top:1px solid #e6ecef;align-items:start}li time{font-variant-numeric:tabular-nums}li span{color:#536575;text-align:right}.empty{padding:24px;background:#f5f7f8}@media print{body{max-width:none;margin:0;padding:0 8mm}.bag{break-inside:avoid}header{margin-top:0}.notice{print-color-adjust:exact;-webkit-print-color-adjust:exact}}@media(max-width:650px){.facts{grid-template-columns:1fr 1fr}li{grid-template-columns:1fr;gap:2px}li span{text-align:left}}
    </style></head><body><header><h1>Rastreabilidade operacional de bolsas NPT</h1><p>Competência por mês de chegada: ${esc(selectedPeriod)} · ${rows.length} bolsa(s)</p><p>Gerado em ${esc(generated)} · fuso horário America/Fortaleza</p></header><p class="notice">Nome do paciente exibido por iniciais. Prontuário e código da bolsa podem permitir identificação. Este documento contém dados pessoais e deve ter acesso restrito.</p>${content}<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));<\/script></body></html>`);
  popup.document.close();
}
function message(text, error = false) {
  clearTimeout(toastTimer); const t = $('#toast'); t.textContent = text; t.hidden = false; t.classList.toggle('error', error);
  toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
}
function commit(next, text) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); }
  catch { throw new Error('Não foi possível salvar neste navegador. A ação não foi concluída.'); }
  state = next; $('#detail-dialog').close(); render(); message(text); $('#new-prescription').focus();
}
function navigate(next) {
  if (role !== 'pharmacist' && ['history','report'].includes(next)) next = 'board';
  view = headings[next] ? next : 'board';
  document.querySelectorAll('.view').forEach(el => { el.hidden = el.id !== `view-${view}`; });
  document.querySelectorAll('[data-view]').forEach(el => { const active = el.dataset.view === view; el.classList.toggle('active',active); if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current'); });
  const [eyebrow, title, description, crumb] = headings[view];
  $('#page-eyebrow').textContent = eyebrow; $('#page-title').textContent = title;
  $('#page-description').textContent = description; $('#breadcrumb-current').textContent = crumb;
  $('#new-prescription').hidden = view !== 'board'; render();
}
function card(r) {
  const blocked = r.condition === 'rejected';
  const action = r.stage === 'review' ? 'Conferir prescrição' : r.stage === 'receiving' ? (blocked ? 'Tratar não conformidade' : 'Registrar chegada') : 'Conferir e dispensar';
  const mode = blocked ? 'occurrence' : r.stage === 'review' ? 'send' : r.stage === 'receiving' ? 'receive' : 'dispense';
  const readOnly = role === 'nursing';
  return `<article class="bag-card ${blocked?'is-blocked':''}" data-record="${esc(r.id)}">
    <div class="card-top"><span class="card-id">${esc(r.id)}</span>${readOnly?'':`<button class="card-open" data-detail="${esc(r.id)}" aria-label="Ver detalhes de ${esc(r.id)}">${icon('open')}</button>`}</div>
    <h3 class="patient-name">${esc(r.patient)}</h3><p class="patient-unit">Leito ${esc(r.bed)} <span aria-hidden="true">·</span> ${esc(r.chart)}</p><span class="unit-pill">${esc(r.unit)}</span>
    <div class="bag-details"><span>${icon('volume')}${esc(r.volume)}</span><span>${icon('drop')}${esc(r.flow)}</span></div>
    ${r.stage==='receiving'?'<div class="stage-readonly">Prescrição concluída · somente leitura</div>':''}
    ${r.stage==='dispensing'?'<div class="stage-readonly">Prescrição e recebimento concluídos · somente leitura</div>':''}
    ${r.lot?`<div class="card-note lot">${icon('bag')}Lote ${esc(r.lot)}</div>`:`<div class="card-note">${icon('clock')}${r.stage==='review'?'Recebida por e-mail':'Aguardando entrega da empresa'}</div>`}
    ${blocked?`<div class="card-alert">${icon('alert')}<span>${esc(r.occurrences.find(o=>o.origin==='supplier')?.reason||'Vistoria reprovada')}.<br>Chegada contabilizada; dispensação bloqueada.</span></div>`:''}
    ${r.stage==='dispensing'?`<div class="card-note">${icon('snow')}Armazenada · retirada habitual às 21h</div>`:''}
    ${readOnly?'':`<button class="button card-action ${blocked?'neutral':'soft'}" data-action="${mode}" data-id="${esc(r.id)}">${action}${icon('arrow')}</button>`}
    <div class="card-foot"><span class="person-dot">${r.stage==='review'?'Farmacêutico':r.stage==='dispensing'?'Plantão noturno':'Equipe da farmácia'}</span><span class="status-tag ${blocked?'amber':r.stage==='receiving'?'blue':''}">${blocked?'PENDÊNCIA':r.stage==='review'?'A CONFERIR':r.stage==='dispensing'?'CONFORME':'ENCAMINHADA'}</span></div>
  </article>`;
}
function renderBoard() {
  const cycleClosed = cycleClosedToday(state);
  $('#cycle-status').hidden = !cycleClosed;
  $('#cycle-status').textContent = cycleClosed
    ? 'Todas as bolsas do ciclo foram encerradas. O quadro está somente para consulta. Novas prescrições serão liberadas amanhã.'
    : '';
  const search = $('#search').value.toLocaleLowerCase('pt-BR').trim();
  const unit = $('#unit-filter').value;
  const records = state.records.filter(r => (!unit || r.unit === unit) && `${r.id} ${r.patient} ${r.lot}`.toLocaleLowerCase('pt-BR').includes(search));
  $('#board').innerHTML = ['review','receiving','dispensing'].map((stage,i)=>{
    const rows = records.filter(r=>r.stage===stage);
    return `<section class="column${cycleClosed?' is-cycle-closed':''}" data-stage="${stage}" aria-disabled="${cycleClosed}" aria-label="${stageNames[stage]}${cycleClosed?' · somente para leitura':''}"><div class="column-head"><span class="step-dot"></span><h2>${i+1}. ${['Prescrição','Recebimento de bolsa','Dispensação'][i]}</h2><span class="column-count">${rows.length}</span>${cycleClosed?'<span class="column-state">LEITURA</span>':''}</div><p class="column-subtitle">${['Conferir e encaminhar a prescrição','Registrar chegada e conferir a bolsa','Reconferir e registrar a entrega'][i]}</p><div class="card-list">${rows.map(card).join('') || (cycleClosed?'<p class="column-empty">Ciclo concluído.<br>Disponível novamente amanhã.</p>':'<p class="column-empty">Nenhum card nesta etapa<br>para os filtros selecionados.</p>')}</div></section>`;
  }).join('');
}
function renderOccurrences() {
  const rows = role==='nursing'?[]:state.records.flatMap(r=>r.occurrences.map(o=>({r,o})));
  $('#view-occurrences').innerHTML = `<div class="section-card"><div class="section-heading"><div><h2>${role==='nursing'?'Sinalização de devolução ou perda':'Problemas sinalizados'}</h2><p class="secondary-copy">${role==='nursing'?'Registre uma bolsa devolvida ou inutilizada na unidade.':'A ocorrência preserva a chegada. A dedução precisa de confirmação do fornecedor.'}</p></div>${role==='nursing'?'':`<span class="status-tag amber">${rows.filter(({o})=>!o.confirmedAt&&o.origin==='supplier').length} TRATATIVA(S) COM A EMPRESA</span>`}</div>${role==='nursing'?'<button class="button primary" id="nursing-report">Sinalizar devolução ou perda</button>':''}${rows.map(({r,o})=>`<article class="occurrence-row"><div><span class="record-chip">${esc(r.id)} · ${esc(r.lot || 'Sem chegada registrada')}</span><h3>${esc(o.reason)}</h3><p>${esc(origins[o.origin])} · ${esc(destinations[o.destination])}</p><p>${o.confirmedAt?`Confirmação registrada em ${date(o.confirmedAt)} · competência ${periodOf(r.receivedAt)}`:o.origin==='supplier'?'Confirmação do fornecedor pendente.':'Ocorrência documental, sem dedução automática.'}</p></div><div class="occurrence-actions">${!o.confirmedAt?`<button class="button" data-action="occurrence" data-id="${esc(r.id)}" data-occurrence="${esc(o.id)}">Detalhar ocorrência</button>`:''}${o.origin==='supplier'&&!o.confirmedAt?`<button class="button primary" data-action="confirm" data-id="${esc(r.id)}" data-occurrence="${esc(o.id)}" ${role!=='pharmacist'?'disabled':''}>Confirmar fornecedor</button>`:''}${role==='pharmacist'?`<button class="button" data-detail="${esc(r.id)}">Ver histórico</button>`:''}</div></article>`).join('') || (role==='nursing'?'<p class="empty-view">Selecione uma bolsa recebida no formulário para registrar a ocorrência.</p>':'<p class="empty-view">Nenhuma ocorrência registrada nos exemplos.</p>')}</div>${role==='nursing'?'':'<div class="info-band">Técnicos e auxiliares podem sinalizar e detalhar problemas. Apenas o farmacêutico registra a confirmação do fornecedor.</div>'}`;
  $('#nursing-report')?.addEventListener('click',openNursingReport);
}
function openNursingReport(){
  const available=state.records.filter(r=>r.receivedAt&&!['closed'].includes(r.stage));
  if(!available.length){message('Não há bolsas recebidas disponíveis para sinalização.',true);return;}
  $('#detail-content').innerHTML=`<p class="eyebrow">PERDAS E DEVOLUÇÕES</p><h2 id="detail-title">Sinalizar devolução ou perda</h2><p class="secondary-copy">Registre uma ocorrência da enfermaria. A chegada permanece contabilizada e não há dedução para a empresa.</p><form id="nursing-form"><label class="field">Bolsa / lote<select class="input" name="id" required>${available.map(r=>`<option value="${esc(r.id)}">${esc(r.id)} · ${esc(r.lot)} · ${esc(r.patient)}</option>`).join('')}</select></label><label class="field">Tipo<select class="input" name="destination"><option value="returned">Devolução à farmácia</option><option value="unusable">Perda / inutilização na unidade</option></select></label><label class="field">Motivo<textarea class="input" name="reason" rows="3" required maxlength="500" placeholder="Ex.: paciente sem acesso; bolsa suspensa..."></textarea></label><div id="action-error" class="form-error" role="alert" hidden></div><div class="form-actions"><button class="button" type="button" id="cancel-action">Cancelar</button><button class="button primary" type="submit">Registrar ocorrência</button></div><p class="detail-hint">Perfil simulado de Enfermagem. Informe somente dados fictícios nesta prévia.</p></form>`;
  $('#cancel-action').onclick=()=>$('#detail-dialog').close();
  $('#nursing-form').onsubmit=event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));try{const next=transition(state,data.id,'nursing-occurrence',data,role,undefined,session.email);commit(next,'Ocorrência da enfermaria registrada. A bolsa continua contabilizada sem dedução para a empresa.');}catch(error){$('#action-error').textContent=error.message;$('#action-error').hidden=false;}};
  if(!$('#detail-dialog').open)$('#detail-dialog').showModal();
}
function eventList(events) {
  return `<ul class="timeline">${events.map(e=>`<li><span class="timeline-symbol">${icon('check')}</span><div><strong>${esc(e.title)}</strong><p>${esc(e.record || '')}${e.record?' · ':''}${esc(e.actor)}</p>${e.record?`<button class="button" data-detail="${esc(e.record)}" aria-label="Ver bolsa ${esc(e.record)}">Ver bolsa</button>`:''}</div><time datetime="${esc(e.at)}">${date(e.at)}</time></li>`).join('')}</ul>`;
}
function renderHistory() {
  const events = state.records.flatMap(r=>r.events.map(e=>({...e,record:r.id}))).sort((a,b)=>new Date(b.at)-new Date(a.at));
  $('#view-history').innerHTML = `<div class="section-card"><div class="section-heading"><div><h2>Registro de atividades</h2><p class="secondary-copy">O e-mail foi digitado nesta demonstração e não é validado por uma conta institucional.</p></div><span class="status-tag">${events.length} EVENTOS</span></div>${eventList(events)}</div>`;
}
function renderReport() {
  const report=monthly(state.records,period);
  $('#view-report').innerHTML = `<div class="section-card"><div class="section-heading"><div><h2>Competência por chegada</h2><p class="secondary-copy">Inclui todas as bolsas que chegaram, mesmo reprovadas na vistoria.</p></div><label class="field">Mês de referência<input type="month" class="input" id="report-period" value="${esc(period)}" required></label></div><div class="report-totals"><div><strong>${report.arrivals}</strong><span>Chegadas registradas</span></div><div><strong>${report.deductions}</strong><span>Deduções confirmadas</span></div><div><strong>${report.accounted}</strong><span>Após deduções confirmadas</span></div><div><strong>${report.pending}</strong><span>Tratativas com a empresa</span></div></div><div class="table-wrap"><table><caption class="sr-only">Bolsas do mês e situação da dedução</caption><thead><tr><th>Prescrição / paciente fictício</th><th>Lote</th><th>Chegada</th><th>Situação</th><th>Dedução</th></tr></thead><tbody>${report.rows.map(r=>`<tr><td><strong>${esc(r.id)}</strong><small>${esc(r.patient)}</small></td><td>${esc(r.lot)}</td><td>${date(r.receivedAt,false)}</td><td>${esc(stageNames[r.stage])}</td><td>${deduction(r)?'<span class="status-tag">CONFIRMADA</span>':pendingSupplier(r)?'<span class="status-tag amber">PENDENTE</span>':'—'}</td></tr>`).join('') || '<tr><td colspan="5">Nenhuma chegada neste mês.</td></tr>'}</tbody></table></div><div class="form-actions"><button class="button" id="export-report">${icon('report')}Exportar quantidades e lotes</button><button class="button primary" id="export-traceability">${icon('report')}Gerar PDF de rastreabilidade</button><span class="secondary-copy">CSV administrativo sem dados do paciente · PDF operacional com acesso restrito</span></div></div><div class="info-band">A dedução pertence ao mês de chegada, mesmo quando a confirmação vem depois. Explore novembro de 2026 para ver um exemplo com confirmação em dezembro. Pendências ainda podem alterar a apuração.</div>`;
  $('#report-period').addEventListener('change',event=>{if(/^\d{4}-\d{2}$/.test(event.target.value)){period=event.target.value;renderReport();}});
  $('#export-report').addEventListener('click',()=>{
    const csv=monthlyCsv(state.records,period,stageNames);
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download=`npt-previa-${period}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Relatório fictício exportado. O histórico foi preservado.');
  });
  $('#export-traceability').addEventListener('click',()=>exportTraceabilityPdf(state.records,period));
}
function render() {
  const active=state.records.filter(r=>['review','receiving','dispensing'].includes(r.stage)).length;
  const received=monthly(state.records,'2026-12').arrivals;
  const pending=state.records.filter(pendingSupplier).length;
  $('#active-count').textContent=active;$('#supplier-count').textContent=pending;
  $('#summary').innerHTML=[[active,'Prescrições em andamento','board'],[received,'Chegadas em dezembro · exemplo','bag'],[pending,'Tratativas com o fornecedor','flag']].map(([n,label,i])=>`<div class="summary-item"><span class="metric-icon">${icon(i)}</span><div><strong class="metric-value">${n}</strong><span class="metric-label">${label}</span></div></div>`).join('');
  $('#new-prescription').disabled=role!=='pharmacist'||cycleClosedToday(state);
  document.querySelectorAll('[data-view="history"],[data-view="report"]').forEach(el=>{el.hidden=role!=='pharmacist';});
  $('#summary').hidden=role==='nursing';
  document.querySelector('.board-toolbar').hidden=role==='nursing';
  document.querySelector('.board-footer').hidden=role!=='pharmacist';
  if(role!=='pharmacist'&&['history','report'].includes(view)) view='board';
  if(role==='nursing'&&!['board','occurrences'].includes(view))view='board';
  navigateViewOnly();
  renderBoard();renderOccurrences();renderHistory();renderReport();decorate();
}
function navigateViewOnly(){document.querySelectorAll('.view').forEach(el=>{el.hidden=el.id!==`view-${view}`;});document.querySelectorAll('[data-view]').forEach(el=>{const active=el.dataset.view===view;el.classList.toggle('active',active);if(active)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});const [eyebrow,title,description,crumb]=headings[view];$('#page-eyebrow').textContent=eyebrow;$('#page-title').textContent=title;$('#page-description').textContent=description;$('#breadcrumb-current').textContent=crumb;$('#new-prescription').hidden=view!=='board';}
const input=(name,label,placeholder='',value='',type='text')=>`<label class="field">${label}<input class="input" name="${name}" type="${type}" required placeholder="${esc(placeholder)}" value="${esc(value)}"></label>`;
const check=(name,label)=>`<label class="check-field"><input type="checkbox" name="${name}" required><span>${label}</span></label>`;
function openDetail(id, mode='detail', occurrenceId='') {
  const r=state.records.find(x=>x.id===id); if(!r)return;
  const o=r.occurrences.find(x=>x.id===occurrenceId)||r.occurrences.find(x=>!x.confirmedAt);
  const titles={ detail:'Detalhes da bolsa',send:'Conferir prescrição',receive:'Registrar chegada',dispense:'Conferir e dispensar',occurrence:'Registrar ocorrência',confirm:'Confirmação do fornecedor' };
  let fields='',submit='',forbidden=false;
  if(mode==='send'){
    fields=check('checked','Avaliei a prescrição recebida e confirmei o encaminhamento à empresa.');submit='Confirmar e aguardar bolsa';forbidden=role!=='pharmacist';
  }else if(mode==='receive'){
    fields=`<div class="info-band">Confira unidade e leito com a prescrição que acompanha a bolsa. Se o paciente mudou de setor, atualize aqui; a alteração ficará registrada no histórico.</div><div class="fields">${input('unit','Unidade atual na prescrição','',r.unit)}${input('bed','Leito atual na prescrição','',r.bed)}</div>${input('lot','Lote exclusivo da bolsa','Ex.: DEMO-B32')}<label class="field">Resultado da vistoria<select class="input" name="condition" id="receipt-condition"><option value="accepted">Conforme</option><option value="rejected">Reprovada</option></select></label><div id="accepted-fields">${check('checked','Conferi identificação, informações da bolsa e condições físicas em relação à prescrição.')}${check('stored','Confirmei o armazenamento da bolsa na geladeira.')}</div><label class="field" id="rejected-fields" hidden>Motivo da reprovação<textarea class="input" name="reason" rows="3" placeholder="Descreva a divergência encontrada"></textarea></label><div class="info-band">A chegada será contabilizada mesmo em caso de reprovação. Uma reprovação impede a dispensação.</div>`;submit='Salvar chegada e vistoria';
  }else if(mode==='dispense'){
    fields=`<div class="fields">${input('delivery','Quem entregou','Profissional fictício')}${input('receiver','Quem recebeu','Responsável fictício')}</div>${check('checked','Reconferi o código/lote da bolsa com a identificação antes da entrega.')}<p class="detail-hint">O horário efetivo é registrado na confirmação. Dispensar não confirma administração ao paciente.</p>`;submit='Confirmar dispensação';
  }else if(mode==='occurrence'){
    fields=`<label class="field">Origem do problema<select class="input" name="origin">${Object.entries(origins).map(([key,label])=>`<option value="${key}" ${key===(o?.origin||(r.condition==='rejected'?'supplier':'hospital'))?'selected':''}>${label}</option>`).join('')}</select></label><label class="field">Motivo / detalhes<textarea class="input" name="reason" rows="3" required placeholder="Descreva o ocorrido. Inclua orientação médica ou da enfermagem, quando pertinente.">${esc(o?.reason||'')}</textarea></label><label class="field">Destino ou encaminhamento<select class="input" name="destination">${Object.entries(destinations).map(([key,label])=>`<option value="${key}" ${key===(o?.destination||'pending')?'selected':''}>${label}</option>`).join('')}</select></label><div class="info-band">Registrar o problema preserva o recebimento. A dedução por defeito da empresa exige uma confirmação separada, registrada pelo farmacêutico.</div>`;submit='Salvar ocorrência';
  }else if(mode==='confirm'){
    fields=`<div class="info-band">${esc(o?.reason||'Nenhuma ocorrência selecionada.')}<br>Destino: ${esc(destinations[o?.destination]||'Pendente')}<br>Competência da chegada: ${esc(periodOf(r.receivedAt)||'—')}</div><div style="margin-top:20px">${input('reference','Referência da confirmação','Ex.: e-mail fictício REF-DEMO-001')}</div>${check('checked','Recebi a confirmação do fornecedor para a dedução deste lote.')}<p class="detail-hint">A referência é ilustrativa; o mecanismo definitivo de comprovação ainda será especificado.</p>`;submit='Registrar confirmação para dedução';forbidden=role!=='pharmacist';
  }
  $('#detail-content').innerHTML=`<p class="eyebrow">${esc(r.id)}</p><h2 id="detail-title">${titles[mode]}</h2><p class="secondary-copy">${esc(stageNames[r.stage])}</p><div class="detail-patient"><strong>${esc(r.patient)}</strong><p>${esc(r.unit)} · Leito ${esc(r.bed)} · ${esc(r.chart)}</p><div class="detail-data"><span>Volume<strong>${esc(r.volume)}</strong></span><span>Vazão<strong>${esc(r.flow)}</strong></span><span>Lote<strong>${esc(r.lot||'Ainda não informado')}</strong></span></div></div>${mode==='detail'?`<div class="detail-shortcuts">${!['done','closed'].includes(r.stage)?`<button class="button primary" data-action="${r.stage==='review'?'send':r.stage==='dispensing'?'dispense':r.receivedAt?'occurrence':'receive'}" data-id="${esc(r.id)}">${r.stage==='review'?'Conferir prescrição':r.stage==='dispensing'?'Registrar dispensação':r.receivedAt?'Tratar ocorrência':'Registrar chegada'}</button>`:''}<button class="button" data-action="occurrence" data-id="${esc(r.id)}">Sinalizar problema</button></div>`:`<form id="action-form"><p class="detail-section-label">${mode==='confirm'?'RESOLUÇÃO COM O FORNECEDOR':'CONFERÊNCIA DA ETAPA'}</p>${fields}${forbidden?'<div class="form-error" role="alert">Esta ação é exclusiva do farmacêutico. Altere o perfil simulado para explorar.</div>':''}<div id="action-error" class="form-error" role="alert" hidden></div><div class="form-actions"><button class="button" type="button" id="cancel-action">Cancelar</button><button class="button primary" type="submit" ${forbidden?'disabled':''}>${submit}</button></div><p class="detail-hint">Identificação registrada como ${esc(session.email)}. E-mail informado para esta demonstração.</p></form>`}${role==='pharmacist'?`<div class="mini-history"><p class="detail-section-label">PERCURSO DESTE CARD</p>${eventList([...r.events].reverse())}</div>`:''}`;
  if(mode!=='detail'){
    $('#cancel-action').onclick=()=>$('#detail-dialog').close();
    $('#action-form').onsubmit=event=>{
      event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.checked=Boolean(data.checked);data.stored=Boolean(data.stored);data.occurrenceId=o?.id;
      try{const next=transition(state,id,mode,data,role,undefined,session.email);commit(next,mode==='receive'&&data.condition==='rejected'?'Chegada registrada. A bolsa foi bloqueada para dispensação.':mode==='confirm'?'Confirmação registrada na competência da chegada.':'Registro salvo. O acompanhamento foi atualizado.');}
      catch(error){$('#action-error').textContent=error.message;$('#action-error').hidden=false;}
    };
    if(mode==='receive')$('#receipt-condition').onchange=()=>{
      const accepted=$('#receipt-condition').value==='accepted';$('#accepted-fields').hidden=!accepted;$('#rejected-fields').hidden=accepted;
      $('#accepted-fields').querySelectorAll('input').forEach(el=>{el.disabled=!accepted;});$('#rejected-fields textarea').required=!accepted;
    };
  }
  decorate();if(!$('#detail-dialog').open)$('#detail-dialog').showModal();
}
function newPrescription() {
  if(role!=='pharmacist'){message('O farmacêutico registra a prescrição recebida.',true);return;}
  if(cycleClosedToday(state)){message('Ciclo diário concluído. Novas prescrições serão liberadas amanhã.',true);return;}
  $('#detail-content').innerHTML=`<p class="eyebrow">INÍCIO DO ACOMPANHAMENTO</p><h2 id="detail-title">Nova prescrição recebida</h2><p class="secondary-copy">Registre os dados do e-mail. A avaliação e o envio vêm na próxima etapa.</p><form id="new-form" style="margin-top:26px">${input('patient','Paciente fictício','Ex.: Paciente fictício A')}<div class="fields">${input('chart','Prontuário fictício','Ex.: DEMO-032')}${input('bed','Leito','Ex.: 12')}</div><label class="field">Unidade<select class="input" name="unit"><option>Clínica médica</option><option>Cirurgia</option><option>UTI</option></select></label><div class="fields">${input('volume','Volume prescrito','Ex.: 1200 mL')}${input('flow','Vazão prescrita','Ex.: 50 mL/h')}</div><p class="detail-hint">Utilize somente dados fictícios. O lote será associado quando conhecido.</p><div id="action-error" class="form-error" role="alert" hidden></div><div class="form-actions"><button class="button" type="button" id="cancel-action">Cancelar</button><button class="button primary" type="submit">Criar card para avaliação</button></div></form>`;
  $('#cancel-action').onclick=()=>$('#detail-dialog').close();
  $('#new-form').onsubmit=event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));const at=new Date().toISOString();if(cycleClosedToday(state,at)){message('Ciclo diário concluído. Novas prescrições serão liberadas amanhã.',true);$('#detail-dialog').close();render();return;}const next=structuredClone(state);next.cycleDate=dayOf(at);next.cycleClosedOn=null;next.cycleClosedAt=null;const id=`NPT-DEMO-${String(next.sequence++).padStart(3,'0')}`;next.records.unshift({...data,id,patient:data.patient.trim(),stage:'review',createdAt:at,lot:'',receivedAt:null,occurrences:[],events:[{title:'Prescrição recebida por e-mail',at,actor:actorLabel()}]});try{commit(next,'Prescrição registrada. O novo card aguarda avaliação.');}catch(error){$('#action-error').textContent=error.message;$('#action-error').hidden=false;}};
  $('#detail-dialog').showModal();decorate();
}
document.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(role==='nursing'&&(button.dataset.detail||button.dataset.action||button.id==='new-prescription'))return;
  if(button.dataset.view)navigate(button.dataset.view);
  if(button.dataset.go)navigate(button.dataset.go);
  if(button.dataset.detail)openDetail(button.dataset.detail);
  if(button.dataset.action)openDetail(button.dataset.id,button.dataset.action,button.dataset.occurrence);
});
$('#new-prescription').onclick=newPrescription;
$('#search').oninput=renderBoard;$('#unit-filter').onchange=renderBoard;
$('#reset-demo').onclick=()=>$('#reset-dialog').showModal();$('#cancel-reset').onclick=()=>$('#reset-dialog').close();
$('#confirm-reset').onclick=()=>{try{const next=createExample();localStorage.setItem(KEY,JSON.stringify(next));state=next;$('#reset-dialog').close();$('#search').value='';$('#unit-filter').value='';navigate('board');message('Exemplos restaurados.');}catch{message('Não foi possível restaurar os exemplos neste navegador.',true);}};
document.querySelector('.brand').onclick=event=>{event.preventDefault();navigate('board');};
$('#login-form').onsubmit=event=>{
  event.preventDefault();
  const data=Object.fromEntries(new FormData(event.currentTarget));
  const nextSession={email:String(data.email||'').trim().toLowerCase(),role:data.role};
  if(!nextSession.email||!ROLE_NAMES[nextSession.role])return;
  try{localStorage.setItem(SESSION_KEY,JSON.stringify(nextSession));}
  catch{$('#login-error').textContent='Não foi possível salvar a identificação neste navegador.';$('#login-error').hidden=false;return;}
  session=nextSession;role=session.role;view='board';
  $('#session-role').textContent=ROLE_NAMES[role];$('#session-email').textContent=session.email;
  $('#login-screen').hidden=true;$('#app-shell').hidden=false;$('#login-error').hidden=true;
  render();message(`Sessão de demonstração iniciada como ${ROLE_NAMES[role]}.`);
};
$('#logout').onclick=()=>{
  try{localStorage.removeItem(SESSION_KEY);}catch{}
  session=null;role='pharmacist';view='board';
  $('#app-shell').hidden=true;$('#login-screen').hidden=false;$('#login-form').reset();
  $('#login-error').hidden=true;$('#login-email').focus();
};
if(session){
  $('#session-role').textContent=ROLE_NAMES[role];$('#session-email').textContent=session.email;
  $('#login-screen').hidden=true;$('#app-shell').hidden=false;render();
}else{
  $('#login-screen').hidden=false;$('#app-shell').hidden=true;$('#login-email').focus();
}
let observedDay = dayOf();
setInterval(() => {
  const today = dayOf();
  if (today !== observedDay && session) {
    observedDay = today;
    render();
  }
}, 60_000);
