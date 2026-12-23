export const STATUS = {
  present: ['✓', 'Presença real'], absent: ['✕', 'Falta'], third: ['◐', 'Assinado por colega'],
  activity: ['✎', 'Atividade'], nocall: ['⊘', 'Sem chamada'], unrecorded: ['?', 'Sem registro'],
};
export const CALLS = { oral: 'Oral', signature: 'Assinatura', signature_checked: 'Assinatura conferida',
  none: 'Não teve chamada', activity: 'Entrega de atividade', other: 'Outro' };

export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const today = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-DD local
export const now = () => `${today()} ${new Date().toTimeString().slice(0, 5)}`;
export const brDate = (iso) => iso.split('-').reverse().join('/');

export function statusOf(records, event, userId) {
  const call = records[event.id];
  if (call?.callType === 'none') return 'nocall';
  return call?.records[userId] ?? 'unrecorded';
}
const PATHS = { present: 'M5 12l5 5 9-10', absent: 'M6 6l12 12M18 6L6 18', third: 'M12 3a9 9 0 1 0 .1 0M12 3v18M16 5v14',
  activity: 'M4 20h4L19 9l-4-4L4 16z', nocall: 'M12 3a9 9 0 1 0 .1 0M6 6l12 12', unrecorded: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 4v.1',
  warn: 'M12 4l9 16H3zm0 6v4m0 3v.1' };
export const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[k]}"/></svg>`;
export const mark = (s) => `<span class="mark ${s}" role="img" aria-label="${STATUS[s][1]}" title="${STATUS[s][1]}">${icon(s)}</span>`;
