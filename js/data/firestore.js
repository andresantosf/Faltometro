import { SDK, firebaseConfig } from '../config/firebase-config.js';

const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map((m) => import(`${SDK}/firebase-${m}.js`)));
const app = A.initializeApp(firebaseConfig);
const auth = U.getAuth(app);
const db = F.getFirestore(app);

let stopMember = () => {};

// Login com Google e acompanhamento, em tempo real, da liberação do e-mail.
export function watchUser(onChange, onError) {
  U.onAuthStateChanged(auth, (user) => {
    stopMember();
    if (!user) return onChange({ email: null, profileId: null });
    // Sessões anônimas da versão antiga são encerradas.
    if (user.isAnonymous) return U.signOut(auth).catch(onError);
    stopMember = F.onSnapshot(F.doc(db, 'allowedUsers', user.email), (snap) => {
      const d = snap.data();
      onChange({ email: user.email, profileId: d?.active === true ? d.profileId : null, registered: snap.exists() });
    }, onError);
  });
}

// Perfis que já têm um e-mail vinculado.
export async function takenProfiles(ids) {
  const snaps = await Promise.all(ids.map((id) => F.getDoc(F.doc(db, 'claims', id))));
  return new Set(ids.filter((_, i) => snaps[i].exists()));
}
// Vincula o e-mail ao perfil. Transação: a tela só muda após a confirmação do servidor.
export async function claimProfile(profileId) {
  const { email, uid } = auth.currentUser;
  const claim = F.doc(db, 'claims', profileId);
  await F.runTransaction(db, async (tx) => {
    if ((await tx.get(claim)).exists()) throw new Error('perfil já em uso');
    tx.set(claim, { uid, createdAt: F.serverTimestamp() });
    tx.set(F.doc(db, 'allowedUsers', email), { profileId, active: true, createdAt: F.serverTimestamp() });
  });
}

export function signIn() {
  const provider = new U.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return U.signInWithPopup(auth, provider);
}
export function logOut() {
  stopMember();
  return U.signOut(auth);
}

export function subscribe(semester, onData, onState) {
  let calls = {}, marks = {};
  const pending = { calls: true, marks: true };
  const emit = () => {
    const out = {};
    for (const id of new Set([...Object.keys(calls), ...Object.keys(marks)]))
      out[id] = { ...calls[id], records: marks[id] ?? {} };
    onData(out);
  };
  const listen = (query, key, apply) => F.onSnapshot(query, { includeMetadataChanges: true }, (snap) => {
    apply(snap.docs);
    pending[key] = snap.metadata.fromCache;
    emit();
    onState(pending.calls || pending.marks ? 'Sem conexão confirmada' : 'Sincronizado');
  }, () => onState('Erro de conexão'));
  const a = listen(F.collection(db, 'semesters', semester, 'events'), 'calls',
    (docs) => { calls = Object.fromEntries(docs.map((d) => [d.id, d.data()])); });
  const b = listen(F.collectionGroup(db, 'attendance'), 'marks', (docs) => {
    marks = {};
    for (const d of docs) {
      const [, sem, , eventId] = d.ref.path.split('/');
      if (sem === semester) (marks[eventId] ??= {})[d.id] = d.data().status;
    }
  });
  return () => { a(); b(); };
}

// Estado atual e histórico na mesma transação. Só resolve após a confirmação do servidor.
async function save(semester, eventId, subjectId, me, fields, pick) {
  const path = ['semesters', semester, 'events', eventId];
  const ref = F.doc(db, ...path, ...(subjectId ? ['attendance', subjectId] : []));
  const log = F.doc(F.collection(db, 'semesters', semester, 'auditLogs'));
  const stamp = { actorProfileId: me, deviceUid: auth.currentUser.uid };
  await F.runTransaction(db, async (tx) => {
    const old = (await tx.get(ref)).data();
    const before = old ? pick(old) : null;
    const after = pick(fields);
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    tx.set(ref, { ...fields, ...stamp, updatedAt: F.serverTimestamp(), lastLogId: log.id });
    tx.set(log, { eventId, subjectProfileId: subjectId, ...stamp, before, after, at: F.serverTimestamp() });
  });
}
export const saveAttendance = (semester, eventId, profileId, me, status) =>
  save(semester, eventId, profileId, me, { status }, (d) => d.status);
export const saveCall = (semester, eventId, me, callType, callNote = '') =>
  save(semester, eventId, null, me, { callType, callNote }, (d) => ({ type: d.callType, note: d.callNote }));

export function watchHistory(semester, eventId, onData, onError) {
  const q = F.query(F.collection(db, 'semesters', semester, 'auditLogs'), F.where('eventId', '==', eventId));
  return F.onSnapshot(q, (snap) => onData(snap.docs.map((d) => d.data())
    .sort((a, b) => (b.at?.toMillis() ?? 0) - (a.at?.toMillis() ?? 0))), onError);
}

export function watchLogs(semester, onData, onError) {
  return F.onSnapshot(F.collection(db, 'semesters', semester, 'auditLogs'), (snap) => onData(snap.docs.map((d) => d.data())
    .sort((a, b) => (b.at?.toMillis() ?? 0) - (a.at?.toMillis() ?? 0))), onError);
}
