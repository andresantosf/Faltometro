import { test, before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp as now } from 'firebase/firestore';

let env;
const as = (uid) => env.authenticatedContext(uid).firestore();
const P = 'semesters/s/events/e/attendance/u2';
const admin = (fn) => env.withSecurityRulesDisabled((c) => fn(c.firestore()));
const write = (db, id, before, after, extra = {}) => {
  const who = { actorProfileId: 'u1', deviceUid: 'ok' };
  const b = writeBatch(db);
  b.set(doc(db, P), { status: after, ...who, updatedAt: now(), lastLogId: id });
  b.set(doc(db, 'semesters/s/auditLogs', id), { eventId: 'e', subjectProfileId: 'u2', ...who, before, after, at: now(), ...extra });
  return b.commit();
};
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-faltas', firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
  await admin((db) => setDoc(doc(db, 'allowedDevices/ok'), { profileId: 'u1', active: true }));
});
after(() => env.cleanup());

test('não autorizado não lê nem grava', async () => {
  await assertFails(getDoc(doc(as('x'), P)));
  await assertFails(write(as('x'), 'x1', null, 'present'));
});
test('ninguém se autoriza nem troca de perfil', async () => {
  await assertFails(setDoc(doc(as('x'), 'allowedDevices/x'), { profileId: 'u1', active: true }));
  await assertFails(updateDoc(doc(as('ok'), 'allowedDevices/ok'), { profileId: 'u2' }));
});
test('frequência exige histórico coerente', async () => {
  const db = as('ok');
  await assertFails(setDoc(doc(db, P), { status: 'present', actorProfileId: 'u1', deviceUid: 'ok', updatedAt: now(), lastLogId: 'n' }));
  await assertFails(write(db, 'a0', null, 'present', { actorProfileId: 'u3' }));
  await assertSucceeds(write(db, 'a1', null, 'present'));
  await assertFails(write(db, 'a2', 'unrecorded', 'absent'));
  await assertSucceeds(write(db, 'a3', 'present', 'absent'));
});
test('histórico e registros não são alterados nem apagados', async () => {
  const db = as('ok');
  await assertFails(updateDoc(doc(db, 'semesters/s/auditLogs/a1'), { after: 'absent' }));
  await assertFails(deleteDoc(doc(db, 'semesters/s/auditLogs/a1')));
  await assertFails(deleteDoc(doc(db, P)));
});
test('aparelho desativado perde o acesso', async () => {
  await admin((db) => updateDoc(doc(db, 'allowedDevices/ok'), { active: false }));
  await assertFails(getDoc(doc(as('ok'), P)));
});
