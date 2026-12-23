import { TYPES } from '../data/loader.js';
import { STATUS, esc, mark, statusOf, today, brDate } from './common.js';

export function renderCalendar(el, { year, month }, events, records, userId, onDay) {
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  el.innerHTML = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
    .map((d) => `<div class="weekday">${d}</div>`).join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= days; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const list = events.filter((e) => e.date === iso);
    const b = document.createElement('button');
    b.className = `day${iso === today() ? ' today' : ''}`;
    b.setAttribute('aria-label', `${brDate(iso)}: ${list.length} evento(s)`);
    b.innerHTML = `<b>${d}</b>` + list.map((e) => {
      const s = statusOf(records, e, userId);
      return `<span class="chip ${s}" data-type="${e.type}">${mark(s)}<span class="abbr"> ${TYPES[e.type].slice(0, 2)}</span><span class="label"> ${e.type === 'class' ? '' : `${TYPES[e.type]}: `}${esc(e.subjectName)}</span></span>`;
    }).join('');
    if (iso === today()) b.setAttribute('aria-current', 'date');
    b.onclick = () => onDay(iso, list);
    el.append(b);
  }
}

export function openDay(dialog, iso, events, onEvent) {
  dialog.innerHTML = `<h2>${brDate(iso)}</h2>` + (events.length
    ? events.map((e, i) => `<button class="event" data-i="${i}"><span>${e.startTime}</span><span><b>${esc(e.subjectName)}</b><br>${TYPES[e.type]}: ${esc(e.title)}</span></button>`).join('')
    : '<p>Nenhum evento neste dia.</p>') + '<form method="dialog"><button>Fechar</button></form>';
  dialog.querySelectorAll('.event').forEach((b) => (b.onclick = () => onEvent(events[b.dataset.i])));
  if (!dialog.open) dialog.showModal();
}
