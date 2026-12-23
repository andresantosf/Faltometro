import { statusOf } from '../ui/common.js';
import { forecast } from './forecast.js';

const round = (n) => Math.round(n * 1e6) / 1e6; // só remove resíduo de ponto flutuante

// now: "AAAA-MM-DD HH:MM". Tudo em minutos.
export function subjectStats(subject, events, records, userId, now) {
  const total = subject.totalWorkloadMinutes;
  const rate = subject.requiredAttendanceRate ?? 0.75;
  const required = round(total * rate), limit = round(total - required);
  let done = 0, credited = 0, absent = 0, uncertain = 0, scheduled = 0;
  const upcoming = [];
  for (const e of events) {
    if (e.subjectId !== subject.id || !e.countsTowardAttendance) continue;
    const m = e.durationMinutes, s = statusOf(records, e, userId);
    const ended = `${e.date} ${e.endTime}` <= now;
    scheduled += m;
    if (ended) done += m;
    if (s === 'present' || s === 'third' || (s === 'activity' && e.countsAsAttendance)) credited += m;
    else if (s === 'absent') absent += m;
    else if (s === 'unrecorded' && !ended) upcoming.push(e);
    else uncertain += m;
  }
  upcoming.sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const needed = Math.max(0, round(required - credited));
  const next = forecast(upcoming, needed);
  const level = absent > limit ? 'broken' : absent === limit ? 'reached' : absent >= limit * 0.75 ? 'near' : 'ok';
  return { total, done, credited, absent, uncertain, limit, available: Math.max(0, round(limit - absent)),
    required, needed, classes: next.classes, enough: next.enough, level,
    incomplete: uncertain > 0 || !next.enough || scheduled < total };
}
