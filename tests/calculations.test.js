import test from 'node:test';
import assert from 'node:assert/strict';
import { subjectStats } from '../js/domain/attendance.js';

const subject = { id: 's', totalWorkloadMinutes: 400 };
const ev = (n, extra) => ({ id: `e${n}`, subjectId: 's', date: `2027-03-0${n}`, startTime: '08:00', endTime: '09:40',
  durationMinutes: 100, type: 'class', countsTowardAttendance: true, ...extra });
const events = [1, 2, 3, 4].map((n) => ev(n));
const run = (marks, list = events, now = '2027-03-02 12:00', s = subject) => subjectStats(s, list,
  Object.fromEntries(Object.entries(marks).map(([id, v]) => [id, { records: { u1: v } }])), 'u1', now);

test('saldo e presença necessária são independentes', () => {
  const r = run({ e1: 'present', e2: 'absent' });
  assert.deepEqual([r.limit, r.available, r.needed, r.classes, r.level], [100, 0, 200, 2, 'reached']);
});
test('acima do limite compromete e faltam eventos', () => {
  const r = run({ e1: 'absent', e2: 'absent' });
  assert.equal(r.level, 'broken'); assert.equal(r.enough, false);
});
test('assinado por colega conta; sem registro e atividade sem crédito não', () => {
  const r = run({ e1: 'third', e2: 'activity' });
  assert.deepEqual([r.credited, r.absent, r.uncertain, r.incomplete], [100, 0, 100, true]);
});
test('atividade autorizada conta; sem chamada é neutro', () => {
  const list = [ev(1, { countsAsAttendance: true }), ev(2)];
  const r = subjectStats(subject, list, { e1: { records: { u1: 'activity' } }, e2: { callType: 'none', records: {} } }, 'u1', '2027-03-05 00:00');
  assert.deepEqual([r.credited, r.absent, r.uncertain], [100, 0, 100]);
});
test('percentual configurável sem resíduo decimal', () => {
  assert.equal(run({}, events, undefined, { ...subject, requiredAttendanceRate: 0.7 }).limit, 120);
});
