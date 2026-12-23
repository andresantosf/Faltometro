// Próximos eventos que podem gerar presença, somados em ordem até cobrir o que falta.
export function forecast(upcoming, needed) {
  let minutes = 0, classes = 0;
  for (const e of upcoming) {
    if (minutes >= needed) break;
    if (e.type === 'activity' && !e.countsAsAttendance) continue;
    minutes += e.durationMinutes; classes++;
  }
  return { classes, enough: minutes >= needed };
}
