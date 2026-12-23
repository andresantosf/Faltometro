export function participation(logs, userId) {
  const made = logs.filter((l) => l.actorProfileId === userId);
  return {
    made: made.length,
    corrections: made.filter((l) => l.before != null && l.before !== 'unrecorded').length,
    thirdAbout: logs.filter((l) => l.subjectProfileId === userId && l.after === 'third').length,
    history: logs.filter((l) => l.actorProfileId === userId || l.subjectProfileId === userId),
  };
}
