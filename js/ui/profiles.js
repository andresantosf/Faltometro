import { STATUS, CALLS, esc, mark, icon, statusOf, now, brDate } from './common.js';
import { subjectStats } from '../domain/attendance.js';
import { participation } from '../domain/statistics.js';

export const card = (u) => `<button class="hero" data-user="${esc(u.id)}" style="--c:${esc(u.color)}">
  <img src="${esc(u.photo)}" alt=""><span>${esc(u.name)}</span><small></small></button>`;

const LEVELS = { ok: ['present', 'Dentro do limite', 'present'], near: ['warn', 'Próximo do limite', 'warn'],
  reached: ['warn', 'Limite atingido', 'absent'], broken: ['absent', 'Frequência mínima comprometida', 'absent'] };
const ORDER = Object.keys(LEVELS);
const hours = (m) => `${(m / 60).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} h`;
const badge = (l) => `<span class="mark ${LEVELS[l][2]}">${icon(LEVELS[l][0])} ${LEVELS[l][1]}</span>`;
const list = (rows) => `<dl>${rows.map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

export function cardSummary(subjects, events, records, userId) {
  const worst = subjects.map((s) => subjectStats(s, events, records, userId, now()).level)
    .sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0];
  return worst ? badge(worst) : '';
}

export function renderSheet(el, user, { subjects, events, records, logs, users }, isMe) {
  const time = now();
  const count = Object.fromEntries(Object.keys(STATUS).map((k) => [k, 0]));
  for (const e of events) {
    const s = statusOf(records, e, user.id);
    if (s !== 'unrecorded' || `${e.date} ${e.endTime}` <= time) count[s]++;
  }
  const stats = subjects.map((s) => [s, subjectStats(s, events, records, user.id, time)]);
  const sum = (k) => stats.reduce((t, [, v]) => t + v[k], 0);
  const name = (id) => users.find((u) => u.id === id)?.name ?? id;
  const p = logs && participation(logs, user.id);
  const value = (v) => v == null ? 'vazio' : typeof v === 'string' ? STATUS[v]?.[1] ?? v : CALLS[v.type] ?? v.type;
  const open = [...el.querySelectorAll('details[open]')].map((d) => d.dataset.k);
  const details = (k, title, body) => `<details data-k="${esc(k)}"${open.includes(k) ? ' open' : ''}><summary>${title}</summary>${body}</details>`;

  const worst = stats.map(([, v]) => v.level).sort((a, b) => ORDER.indexOf(b) - ORDER.indexOf(a))[0];
  const meter = (label, value, max, level) => `<label class="meter"><span>${label} <b>${hours(value)} de ${hours(max)}</b></span><progress class="${level}" value="${max ? value : 1}" max="${max || 1}"></progress></label>`;

  el.innerHTML = `<div class="who"><img src="${esc(user.photo)}" alt=""><div><h2>${esc(user.name)}</h2><p>${isMe ? 'Sua ficha' : 'Ficha consultada'}</p></div></div>
    <dl class="kpis"><div><dt>Presença confirmada</dt><dd>${hours(sum('credited'))}</dd></div><div><dt>Faltas acumuladas</dt><dd>${hours(sum('absent'))}</dd></div>
      <div class="status"><dt>Situação de frequência (matéria mais crítica)</dt><dd>${worst ? badge(worst) : 'Sem matérias'}</dd></div></dl>
    ${details('counts', 'Registros por situação', `<ul class="counts">${Object.entries(STATUS).map(([k, v]) => `<li>${mark(k)} ${v[1]} <b>${count[k]}</b></li>`).join('')}</ul>`)}
    <h3 class="section">Por matéria</h3>
    ${stats.map(([s, v]) => details(s.id, `<span>${esc(s.name)}</span>${badge(v.level)}<small>Saldo de faltas: ${hours(v.available)}${v.enough ? '' : '. Eventos futuros insuficientes'}</small>`,
      meter('Faltas usadas do limite', v.absent, v.limit, v.level) + meter('Presença confirmada', v.credited, v.required, '') +
      list([['Presença que falta', hours(v.needed)], ['Aulas/eventos futuros necessários', v.enough ? v.classes : 'insuficientes'],
        ['Carga total', hours(v.total)], ['Já realizadas', hours(v.done)], ['Presença confirmada', hours(v.credited)],
        ['Faltas acumuladas', hours(v.absent)], ['Limite de faltas', hours(v.limit)], ['Saldo de faltas', hours(v.available)], ['Presença mínima', hours(v.required)]]) +
      `<p>${v.needed > 0 ? 'Frequência mínima ainda não alcançada.' : 'Frequência mínima alcançada.'}</p>
      ${v.enough ? '' : '<p class="alert">Os eventos futuros cadastrados não cobrem a presença que falta.</p>'}
      ${v.incomplete ? `<p class="alert">Previsão pouco confiável: ${hours(v.uncertain)} sem comprovação, ou calendário incompleto.</p>` : ''}`)).join('')}
    ${details('part', 'Participação e histórico', p ? list([['Registros feitos', p.made], ['Correções', p.corrections], ['Vezes que um colega assinou por este perfil', p.thirdAbout]]) +
      `<h3>Histórico (30 mais recentes)</h3><ul class="timeline">${p.history.slice(0, 30).map((l) => {
        const e = events.find((x) => x.id === l.eventId);
        return `<li><time>${l.at?.toDate().toLocaleString('pt-BR') ?? ''}</time>${esc(name(l.actorProfileId))} alterou ${esc(l.subjectProfileId ? name(l.subjectProfileId) : 'a chamada')} em ${esc(e ? `${e.title} (${brDate(e.date)})` : l.eventId)}: ${esc(value(l.before))} → ${esc(value(l.after))}</li>`;
      }).join('') || '<li>Nenhuma alteração.</li>'}</ul>` : '<p>Carregando histórico.</p>')}`;
}
