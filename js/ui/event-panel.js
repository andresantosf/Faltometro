import { TYPES } from '../data/loader.js';
import { STATUS, CALLS, esc, brDate } from './common.js';

const describe = (v) => v == null ? 'vazio' : typeof v === 'string' ? STATUS[v]?.[1] ?? v
  : `${CALLS[v.type] ?? v.type}${v.note ? ` (${v.note})` : ''}`;

export function openEvent(dialog, e, { users, me, semester, api }) {
  const name = (id) => esc(users.find((u) => u.id === id)?.name ?? id);
  const opts = (list) => list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  dialog.innerHTML = `<h2>${esc(e.title)}</h2>
    <p class="meta">${esc(e.subjectName)}<br>${TYPES[e.type]}, ${brDate(e.date)}, ${e.startTime} às ${e.endTime} (${e.durationMinutes} min)</p>
    <p>${esc(e.description)}${e.countsTowardAttendance ? '' : ' Este evento não conta para a frequência.'}${
      e.type === 'activity' ? ` A entrega ${e.countsAsAttendance ? 'conta' : 'não conta'} como presença.` : ''}</p>
    <label class="row">Chamada <select id="call"><option value="" disabled>Não registrada</option>${opts(Object.entries(CALLS))}</select></label>
    <label class="row" id="noteRow" hidden>Qual? <input id="note" maxlength="200"></label>
    <p id="hint" hidden>Sem chamada: ninguém recebe presença nem falta.</p>
    ${users.map((u) => `<label class="row person"><span><img src="${esc(u.photo)}" alt="">${esc(u.name)}</span><select data-p="${u.id}">${opts(
      Object.entries(STATUS).filter(([k]) => k !== 'nocall').map(([k, v]) => [k, v[1]]))}</select></label>`).join('')}
    <p id="msg" role="status"></p>
    <details><summary>Histórico</summary><ul id="log" class="timeline"><li>Carregando</li></ul></details>
    <form method="dialog"><button>Fechar</button></form>`;
  const q = (s) => dialog.querySelector(s);
  const selects = [...dialog.querySelectorAll('[data-p]')];
  const call = q('#call'), note = q('#note');
  let records = {}, busy = false, signedBy = {};
  // Ninguém marca a si mesmo como assinado por outro; a opção só exibe o que um colega registrou.
  const own = q(`[data-p="${me}"] option[value=third]`);
  if (own) own.disabled = true;
  const relabel = () => {
    for (const s of selects) {
      const id = s.dataset.p;
      const by = records[e.id]?.records[id] === 'third' ? signedBy[id] : id === me ? null : me;
      s.querySelector('[value=third]').textContent = `Assinado por ${users.find((u) => u.id === by)?.name ?? 'colega'}`;
    }
  };

  function update(next = records) {
    records = next;
    const r = records[e.id];
    if (busy) return;
    call.value = r?.callType ?? '';
    if (document.activeElement !== note) note.value = r?.callNote ?? '';
    q('#noteRow').hidden = call.value !== 'other';
    const none = call.value === 'none';
    q('#hint').hidden = !none;
    for (const s of selects) { s.value = r?.records[s.dataset.p] ?? 'unrecorded'; s.disabled = none; s.closest('.row').className = `row person ${none ? 'nocall' : s.value}`; }
    relabel();
  }
  // Só diz "Salvo" depois da confirmação do Firebase.
  async function run(action) {
    busy = true;
    const all = [call, note, ...selects];
    all.forEach((x) => (x.disabled = true));
    q('#msg').textContent = 'Salvando';
    q('#msg').dataset.s = 'saving';
    let state = 'ok';
    let text = 'Salvo';
    try { await action(); } catch (err) { state = 'error'; text = `Alteração não salva (${err.code ?? err.message}). Tente de novo.`; }
    busy = false;
    all.forEach((x) => (x.disabled = false));
    q('#msg').textContent = text;
    q('#msg').dataset.s = state;
    update();
  }
  const saveCall = () => { const type = call.value, text = type === 'other' ? note.value.trim() : '';
    run(() => api.saveCall(semester, e.id, me, type, text)); };
  call.onchange = () => { q('#noteRow').hidden = call.value !== 'other'; saveCall(); };
  note.onchange = saveCall;
  for (const s of selects) s.onchange = () => { const v = s.value; run(() => api.saveAttendance(semester, e.id, s.dataset.p, me, v)); };

  const stop = api.watchHistory(semester, e.id, (logs) => {
    signedBy = {};
    for (const l of logs) if (l.after === 'third') signedBy[l.subjectProfileId] ??= l.actorProfileId; // mais recente primeiro
    relabel();
    q('#log').innerHTML = logs.map((l) => `<li><time>${l.at?.toDate().toLocaleString('pt-BR') ?? ''}</time>${name(l.actorProfileId)} alterou ${
      l.subjectProfileId ? name(l.subjectProfileId) : 'a chamada'}, de “${esc(describe(l.before))}” para “${esc(describe(l.after))}”</li>`).join('')
      || '<li>Nenhuma alteração ainda.</li>';
  }, () => { q('#log').innerHTML = '<li>Não foi possível carregar o histórico.</li>'; });
  return { update, stop };
}
