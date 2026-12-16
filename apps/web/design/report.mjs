import { monthly, deduction, pendingSupplier } from './model.mjs';

const quote = value => {
  const text = String(value ?? '');
  return `"${(/^[=+@\-\t\r\n]/.test(text) ? "'" + text : text).replace(/"/g, '""')}"`;
};

export function monthlyCsv(records, period, stageNames) {
  const report = monthly(records, period);
  // Explicit allowlist: patient, chart, bed, clinical data and free text never leave here.
  const rows = [
    ['Tipo de registro', 'Competência', 'Indicador', 'Lote', 'Chegada', 'Situação', 'Dedução', 'Quantidade'],
    ...[
      ['Total de bolsas recebidas', report.arrivals],
      ['Deduções confirmadas', report.deductions],
      ['Quantidade final após deduções confirmadas', report.accounted],
      ['Bolsas com dedução pendente', report.rows.filter(r => !deduction(r) && pendingSupplier(r)).length]
    ].map(([label, total]) => ['Resumo', period, label, '', '', '', '', total]),
    ...report.rows.map(r => ['Bolsa', period, '', r.lot, r.receivedAt, stageNames[r.stage],
      deduction(r) ? 'Confirmada' : pendingSupplier(r) ? 'Pendente' : 'Sem dedução', 1])
  ];
  return '\uFEFF' + rows.map(row => row.map(quote).join(';')).join('\r\n');
}
