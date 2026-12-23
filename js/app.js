import { loadConfig, TYPES } from './data/loader.js';
import { card, cardSummary, renderSheet } from './ui/profiles.js';
import { renderCalendar, openDay } from './ui/calendar.js';
import { openEvent } from './ui/event-panel.js';
import { STATUS, esc, mark, today } from './ui/common.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};

const setTheme = (t) => { document.documentElement.dataset.theme = t; };
setTheme(store.get('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(t); store.set('theme', t);
};

async function start() {
  const { semester, users, subjects, events, errors } = await loadConfig();
  $('errors').innerHTML = errors.map(esc).join('<br>');
  let records = {}, logs = null;
  // A identidade vem só do aparelho aprovado; "viewing" é apenas o perfil consultado.
  let me = null, viewing = null, stop = null, api = null, panel = null;
  const closePanel = () => { panel?.stop(); panel = null; };
  $('dialog').addEventListener('close', closePanel);
  let preview = null;

  const now = today();
  const hasNow = events.some((e) => e.date.startsWith(now.slice(0, 7)));
  const start = hasNow ? now : (events.find((e) => e.date >= now) ?? events.at(-1))?.date ?? now;
  const shown = { year: +start.slice(0, 4), month: +start.slice(5, 7) - 1 };

  const options = (el, all, list) => (el.innerHTML = (all ? `<option value="">${all}</option>` : '') +
    list.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(''));
  options($('fSubject'), 'Todas', subjects.map((s) => [s.id, s.name]));
  options($('fType'), 'Todos', Object.entries(TYPES));
  options($('fUser'), '', users.map((u) => [u.id, u.name]));
  $('bar').innerHTML = users.map(card).join('');
  $('legend').innerHTML = Object.entries(STATUS).map(([k, v]) => `<span>${mark(k)} ${v[1]}</span>`).join('') + '<span>Au: aula. Pr: prova. At: atividade. Ou: outro.</span>';

  function render() {
    $('dashboard').hidden = !me;
    if (!me) return;
    const id = preview ?? viewing;
    $('fUser').value = viewing;
    for (const b of $('bar').children) b.setAttribute('aria-pressed', b.dataset.user === viewing);
    renderSheet($('sheet'), users.find((u) => u.id === id), { subjects, events, records, logs, users }, id === me);
    for (const b of $('bar').children) b.querySelector('small').innerHTML = cardSummary(subjects, events, records, b.dataset.user);
    const orphans = Object.keys(records).filter((k) => !events.some((e) => e.id === k));
    $('errors').innerHTML = [...errors, ...(orphans.length ? [`Registros sem evento no schedule.json (mantidos no banco): ${orphans.join(', ')}`] : [])].map(esc).join('<br>');
    $('month').textContent = new Date(shown.year, shown.month).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const list = events.filter((e) => (!$('fSubject').value || e.subjectId === $('fSubject').value) &&
      (!$('fType').value || e.type === $('fType').value));
    const active = [$('fSubject'), $('fType')].filter((x) => x.value).length;
    $('filterTitle').textContent = active ? `Filtros (${active} em uso)` : 'Filtros';
    renderCalendar($('calendar'), shown, list, records, id, (iso, day) => openDay($('dialog'), iso, day, (e) => {
      closePanel();
      panel = openEvent($('dialog'), e, { users, me, semester, api });
      panel.update(records);
    }));
    panel?.update(records);
  }

  for (const b of $('bar').children) {
    b.onclick = () => { viewing = b.dataset.user; preview = null; render(); };
    if (matchMedia('(hover: hover)').matches) {
      b.onmouseenter = () => { preview = b.dataset.user; render(); };
      b.onmouseleave = () => { preview = null; render(); };
    }
  }
  $('fUser').onchange = () => { viewing = $('fUser').value; render(); };
  $('fSubject').onchange = $('fType').onchange = render;
  const move = (n) => {
    const d = new Date(shown.year, shown.month + n);
    shown.year = d.getFullYear(); shown.month = d.getMonth(); render();
  };
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  const status = (t) => { $('sync').textContent = t; $('sync').dataset.s = t; };
  api = await import('./data/firestore.js');
  const fail = (e) => {
    closePanel(); $('dialog').close();
    stop?.(); stop = me = null; records = {}; logs = null; render();
    status('Erro de conexão');
    $('errors').textContent = `Falha no Firebase (${e.code ?? e.message}). Recarregue a página.`;
  };
  const { watchUser, subscribe } = api;
  $('google').onclick = () => {
    $('errors').textContent = '';
    api.signIn().catch((e) => {
      if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
      $('errors').textContent = `Não foi possível entrar (${e.code ?? e.message}). Permita pop-ups e abra o site no Chrome ou Safari.`;
    });
  };
  $('logout').onclick = () => {
    closePanel(); $('dialog').close();
    stop?.(); stop = null;
    api.logOut().catch(fail);
  };
  async function chooseProfile() {
    const box = $('profiles'), ok = $('claim');
    let pick = null;
    ok.disabled = true; ok.textContent = 'Escolha um perfil';
    box.textContent = 'Carregando perfis';
    try {
      const taken = await api.takenProfiles(users.map((u) => u.id));
      box.innerHTML = users.map(card).join('');
      for (const b of box.children) {
        const u = users.find((x) => x.id === b.dataset.user);
        b.disabled = taken.has(u.id);
        b.querySelector('small').textContent = b.disabled ? 'Já em uso' : 'Livre';
        b.onclick = () => {
          pick = u.id;
          for (const x of box.children) x.setAttribute('aria-pressed', x === b);
          ok.disabled = false; ok.textContent = `Vincular como ${u.name}`;
        };
      }
    } catch (e) { box.textContent = ''; $('errors').textContent = `Não foi possível carregar os perfis (${e.code ?? e.message}).`; }
    ok.onclick = () => {
      ok.disabled = true; ok.textContent = 'Vinculando';
      api.claimProfile(pick).catch(async (e) => {
        await chooseProfile();
        $('errors').textContent = `Não foi possível vincular (${e.code ?? e.message}).`;
      });
    };
  }
  watchUser(({ email, profileId, registered }) => {
    const known = users.some((u) => u.id === profileId);
    closePanel(); $('dialog').close();
    stop?.(); stop = null; records = {}; logs = null;
    me = viewing = known ? profileId : null;
    $('login').hidden = !!email;
    $('pending').hidden = !email || known || !registered;
    $('register').hidden = !email || registered;
    $('newEmail').textContent = email ?? '';
    $('errors').textContent = '';
    if (email && !registered) chooseProfile();
    $('logout').hidden = !email;
    $('email').textContent = email ?? '';
    render();
    if (!known) return status(email ? 'Aguardando autorização' : 'Desconectado');
    status('Carregando');
    const a = subscribe(semester, (data) => { records = data; render(); }, status);
    const b = api.watchLogs(semester, (data) => { logs = data; render(); }, () => status('Erro de conexão'));
    stop = () => { a(); b(); };
  }, fail);
}

start().catch((e) => { $('errors').textContent = `Não foi possível carregar o site. ${e.message}`; });
