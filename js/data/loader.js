// Carrega e valida os arquivos JSON da raiz. Caminhos relativos a este módulo (funciona em subdiretório).
const read = async (file) => {
  const res = await fetch(new URL(`../../${file}`, import.meta.url), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${file}: erro ${res.status}`);
  return res.json().catch(() => { throw new Error(`${file}: JSON inválido (confira vírgulas e aspas)`); });
};

export const TYPES = { class: 'Aula', exam: 'Prova', activity: 'Atividade', other: 'Outro' };
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export async function loadConfig() {
  const [{ users }, schedule] = await Promise.all([read('users.json'), read('schedule.json')]);
  const errors = [];
  const seen = new Set();
  const unique = (id) => { if (!id || seen.has(id)) errors.push(`ID ausente ou repetido: ${id}`); seen.add(id); };

  if (users.length !== 6) errors.push('users.json deve ter exatamente 6 integrantes.');
  users.forEach((u) => unique(u.id));

  const events = schedule.subjects.flatMap((subject) => {
    unique(subject.id);
    if (!(subject.totalWorkloadMinutes > 0)) errors.push(`${subject.id}: carga horária inválida.`);
    const rate = subject.requiredAttendanceRate ?? 0.75;
    if (!(rate > 0 && rate <= 1)) errors.push(`${subject.id}: frequência mínima deve ficar entre 0 e 1.`);
    if ((subject.noCallPolicy ?? 'neutral') !== 'neutral' || (subject.absencePolicy ?? 'hours') !== 'hours')
      errors.push(`${subject.id}: só há suporte a noCallPolicy "neutral" e absencePolicy "hours".`);
    const sum = subject.sessions.reduce((t, e) => t + (e.countsTowardAttendance === false ? 0 : e.durationMinutes), 0);
    if (sum > subject.totalWorkloadMinutes) errors.push(`${subject.id}: os eventos somam mais que a carga horária.`);
    return subject.sessions.map((e) => {
      unique(e.id);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) errors.push(`${e.id}: data deve ser AAAA-MM-DD.`);
      if (!(minutes(e.endTime) > minutes(e.startTime))) errors.push(`${e.id}: horários inválidos.`);
      if (!(e.durationMinutes > 0)) errors.push(`${e.id}: duração inválida.`);
      if (!TYPES[e.type]) errors.push(`${e.id}: tipo desconhecido.`);
      return { ...e, countsTowardAttendance: e.countsTowardAttendance ?? true, subjectId: subject.id, subjectName: subject.name,
        countsAsAttendance: e.countsAsAttendance ?? subject.activityAttendanceEnabled ?? subject.activityCountsAsAttendance ?? false };
    });
  });
  events.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  return { semester: schedule.semester, users: [...users].sort((a, b) => a.order - b.order), subjects: schedule.subjects, events, errors };
}
